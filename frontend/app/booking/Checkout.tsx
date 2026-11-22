import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Lock } from "lucide-react";
import { type ChangeEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { Link, useNavigate } from "react-router";
import { z } from "zod";

import { ApiError, type BookingRequest, type Catalog, type ServiceAnswers } from "~/api/client";
import { queryKeys, useAvailability, useCreateBooking, useQuote } from "~/api/queries";
import { randomId } from "~/lib/id";
import { formatCents } from "~/lib/money";
import { formatDayShort, formatWindow } from "~/lib/dates";
import { serviceMeta, servicePath } from "~/services/meta";
import type { ServiceModule } from "~/services/types";
import { Button } from "~/ui/Button";
import { PageContainer } from "~/ui/content";
import { Checkbox, SelectField, TextField } from "~/ui/fields";
import { FormCard } from "~/ui/FormCard";
import { ICON_STROKE } from "~/ui/icons";
import { Notice } from "~/ui/Notice";
import { PriceCard } from "~/ui/pricing";

import { useDraftStore } from "./draft";
import { checkoutDisplay, paymentCaption } from "./price";

const STATE_NAMES: Record<string, string> = { CA: "California" };

const digits = (s: string) => s.replace(/\D/g, "");
const usPhone = (s: string) => {
  const d = digits(s);
  return d.length === 10 || (d.length === 11 && d.startsWith("1"));
};

const checkoutSchema = z.object({
  date: z.string().min(1, "Choose a date."),
  slotStart: z.string().min(1, "Choose an arrival window."),
  street: z.string().trim().min(1, "Enter your street address.").max(200, "Keep this under 200 characters."),
  unit: z.string().trim().max(50, "Keep this under 50 characters."),
  city: z.string().trim().min(1, "Enter your city.").max(100, "Keep this under 100 characters."),
  fullName: z.string().trim().min(1, "Enter your full name.").max(100, "Keep this under 100 characters."),
  email: z.string().trim().regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email address."),
  phone: z.string().refine(usPhone, "Enter a 10-digit US phone number."),
  terms: z.boolean().refine((v) => v, "Please agree to the Service Terms and Cancellation Policy."),
  paymentAuthorization: z.boolean().refine((v) => v, "Please authorize Fidura to save your payment method."),
});
type CheckoutValues = z.infer<typeof checkoutSchema>;

/** API field path → checkout form field. */
const fieldMap: Record<string, keyof CheckoutValues> = {
  slotStart: "slotStart",
  "address.street": "street",
  "address.unit": "unit",
  "address.city": "city",
  "address.state": "city",
  "contact.fullName": "fullName",
  "contact.email": "email",
  "contact.phone": "phone",
  "consent.terms": "terms",
  "consent.paymentAuthorization": "paymentAuthorization",
};

type Props = {
  module: ServiceModule;
  answers: ServiceAnswers;
  catalog: Catalog;
};

/**
 * One continuous checkout page (mobile mockups pp. 7–8): appointment first,
 * then the automatically updated price, address, contact, payment and a
 * single submit. No header, no repeated sections, no extra "continue" step.
 */
export function Checkout({ module, answers, catalog }: Props) {
  const { slug } = module;
  const zip = (answers as { zip: string }).zip;
  const timezone = catalog.timezone;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const setSlot = useDraftStore((s) => s.setSlot);
  const create = useCreateBooking();
  const [formError, setFormError] = useState<ReactNode>(null);
  const [priceChanged, setPriceChanged] = useState<number | null>(null);
  const attempt = useRef<{ body: string; key: string } | null>(null);

  const ext = module.checkout;
  const schema = useMemo(() => (ext ? checkoutSchema.extend(ext.shape) : checkoutSchema), [ext]);
  const savedSlot = useDraftStore.getState().drafts[slug]?.slotStart; // seeds the form only
  const methods = useForm<CheckoutValues>({
    resolver: zodResolver(schema) as never,
    mode: "onTouched",
    defaultValues: {
      ...(ext?.defaults as Partial<CheckoutValues>),
      date: savedSlot?.slice(0, 10) ?? "",
      slotStart: savedSlot ?? "",
      street: "",
      unit: "",
      city: "",
      fullName: "",
      email: "",
      phone: "",
      terms: false,
      paymentAuthorization: false,
    },
  });
  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = methods;
  const [date, slotStart] = useWatch({ control, name: ["date", "slotStart"] });

  const availability = useAvailability(slug, zip);
  const openDays = useMemo(
    () => (availability.data?.days ?? []).filter((d) => d.slots.some((s) => s.available)),
    [availability.data],
  );
  const windows = openDays.find((d) => d.date === date)?.slots.filter((s) => s.available) ?? [];

  // A saved or chosen window that's no longer open is dropped.
  useEffect(() => {
    if (!availability.data || !slotStart) return;
    const stillOpen = availability.data.days.some((d) => d.slots.some((s) => s.start === slotStart && s.available));
    if (!stillOpen) {
      setValue("slotStart", "");
      setSlot(slug, undefined);
    }
  }, [availability.data, slotStart, setValue, setSlot, slug]);

  // The range is only shown until a window is chosen.
  const rangeQuote = useQuote(slotStart ? undefined : answers);
  const slotQuote = useQuote(slotStart ? answers : undefined, slotStart || undefined);
  const price = checkoutDisplay(rangeQuote, slotQuote, !!slotStart);

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null);
    const amount = slotQuote.data?.amountCents;
    if (amount === undefined || slotQuote.isPlaceholderData) {
      setError("slotStart", { message: "Your price is still loading. Please try again in a moment." });
      return;
    }
    const body: BookingRequest = {
      answers,
      slotStart: v.slotStart,
      expectedAmountCents: amount,
      address: { street: v.street, ...(v.unit ? { unit: v.unit } : {}), city: v.city, state: catalog.serviceState },
      contact: { fullName: v.fullName, email: v.email, phone: v.phone },
      consent: { terms: v.terms, paymentAuthorization: v.paymentAuthorization },
      ...ext?.toRequest(v as Record<string, unknown>),
    };
    try {
      // Same details → same key, so a retry after a dropped connection can't double-book.
      const json = JSON.stringify(body);
      if (attempt.current?.body !== json) attempt.current = { body: json, key: randomId() };
      const booking = await create.mutateAsync({ body, idempotencyKey: attempt.current.key });
      queryClient.setQueryData(queryKeys.booking(booking.id), booking);
      // The confirmation page clears the draft; clearing it here would trigger
      // this route's "answers missing" redirect first.
      navigate(`${servicePath(slug)}/confirmation/${booking.id}`, { replace: true, state: { justBooked: true } });
    } catch (e) {
      handleFailure(e);
    }
  });

  function handleFailure(e: unknown) {
    if (!(e instanceof ApiError)) {
      setFormError("We couldn't reach Fidura. Check your connection and try again — nothing was booked.");
      return;
    }
    const p = e.problem;
    if (p.code === "price_changed" && p.quote?.amountCents !== undefined) {
      queryClient.setQueryData(queryKeys.quote(answers, slotStart), p.quote);
      setPriceChanged(p.quote.amountCents);
      return;
    }
    if (p.code.startsWith("slot_")) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.availability(slug, zip) });
    }
    let mapped = false;
    let answersInvalid = false;
    for (const f of p.fieldErrors ?? []) {
      const field = (fieldMap[f.field] ?? ext?.fieldMap[f.field]) as keyof CheckoutValues | undefined;
      if (field) {
        setError(field, { message: f.message }, { shouldFocus: !mapped });
        mapped = true;
      } else if (f.field.startsWith("answers.")) {
        answersInvalid = true;
      }
    }
    if (answersInvalid) {
      setFormError(
        <>
          Some of your service details need another look.{" "}
          <Link to={servicePath(slug)} className="font-semibold underline underline-offset-4">
            Review your answers
          </Link>
        </>,
      );
    } else if (!mapped) {
      setFormError(p.detail ?? p.title);
    }
  }

  const step = { appointment: 1, address: 2, contact: 3, extras: 4, payment: 4 + (ext?.steps ?? 0) };
  const submitLabel = module.needsReview?.(answers, catalog) ? "Submit Request" : "Confirm Booking";

  return (
    <PageContainer>
      <h1 className="sr-only">Complete your booking: {serviceMeta[slug].name}</h1>
      <FormProvider {...methods}>
      <form noValidate onSubmit={onSubmit} className="space-y-4">
        <FormCard step={step.appointment} title="Preferred Appointment" description="Choose an available date and time.">
          {availability.isPending ? (
            <p className="text-help text-muted">Loading available times…</p>
          ) : availability.error ? (
            <p className="text-help text-champagne-strong">
              We couldn't load available times.{" "}
              <button type="button" onClick={() => void availability.refetch()} className="font-semibold underline">
                Try again
              </button>
            </p>
          ) : openDays.length === 0 ? (
            <p className="text-help text-muted">There are no openings in the next two weeks.</p>
          ) : (
            <>
              <SelectField
                label="Preferred Date"
                placeholder="Select a date"
                options={openDays.map((d) => ({ value: d.date, label: formatDayShort(d.date) }))}
                error={errors.date?.message}
                {...register("date", {
                  onChange: () => {
                    setValue("slotStart", "");
                    setSlot(slug, undefined);
                    setPriceChanged(null);
                  },
                })}
              />
              <SelectField
                label="Preferred Arrival Window"
                placeholder={date ? "Select a window" : "Choose a date first"}
                disabled={!date}
                options={windows.map((s) => ({ value: s.start, label: formatWindow(s.start, s.end, timezone) }))}
                error={errors.slotStart?.message}
                {...register("slotStart", {
                  onChange: (e: ChangeEvent<HTMLSelectElement>) => {
                    setSlot(slug, e.target.value || undefined);
                    setPriceChanged(null);
                  },
                })}
              />
            </>
          )}
        </FormCard>

        <PriceCard price={price} />
        {priceChanged !== null && (
          <div role="status">
            <Notice>
              The price for this appointment is now <strong className="text-charcoal">{formatCents(priceChanged)}</strong>.
              Please review it before you confirm.
            </Notice>
          </div>
        )}

        <FormCard step={step.address} title="Service Address" description="Enter your service location below.">
          <TextField
            label="Street address"
            autoComplete="address-line1"
            error={errors.street?.message}
            {...register("street")}
          />
          <TextField
            label="Apartment / Unit"
            optional
            autoComplete="address-line2"
            placeholder="Apartment / suite"
            error={errors.unit?.message}
            {...register("unit")}
          />
          <TextField label="City" autoComplete="address-level2" error={errors.city?.message} {...register("city")} />
          <p className="text-help text-muted">
            {STATE_NAMES[catalog.serviceState] ?? catalog.serviceState} · ZIP {zip}
          </p>
        </FormCard>

        <FormCard step={step.contact} title="Your Information">
          <TextField label="Full Name" autoComplete="name" error={errors.fullName?.message} {...register("fullName")} />
          <TextField
            label="Email Address"
            type="email"
            inputMode="email"
            autoComplete="email"
            error={errors.email?.message}
            {...register("email")}
          />
          <TextField
            label="Phone Number"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            error={errors.phone?.message}
            {...register("phone")}
          />
        </FormCard>

        {ext && <ext.Section firstStep={step.extras} />}

        <FormCard step={step.payment} title="Secure Payment">
          <div className="flex gap-3 rounded-control border border-champagne/40 bg-champagne-subtle p-3">
            <Lock aria-hidden className="mt-0.5 size-5 shrink-0 text-champagne" strokeWidth={ICON_STROKE} />
            <div className="text-help">
              <p className="font-semibold">Secure Card on File — Stripe</p>
              <p className="text-muted">
                Card details are encrypted. {slotQuote.data ? `${paymentCaption(slotQuote.data)}.` : "Charge timing depends on the selected service."}
              </p>
            </div>
          </div>
          {catalog.demo && (
            <Notice>Demo: card details aren't collected here and nothing will be charged.</Notice>
          )}
          <Checkbox
            label="I agree to the Service Terms and Cancellation Policy."
            error={errors.terms?.message}
            {...register("terms")}
          />
          <Checkbox
            label="I authorize Fidura to save my payment method and charge it in accordance with the accepted terms."
            error={errors.paymentAuthorization?.message}
            {...register("paymentAuthorization")}
          />
          {formError && (
            <div role="alert">
              <Notice>{formError}</Notice>
            </div>
          )}
          <Button
            type="submit"
            block
            loading={isSubmitting}
            trailing={<ArrowRight aria-hidden className="size-5" />}
          >
            {isSubmitting ? "Submitting…" : submitLabel}
          </Button>
        </FormCard>
      </form>
      </FormProvider>
    </PageContainer>
  );
}
