import { CalendarPlus, Lock, Phone } from "lucide-react";

import type { Booking, Catalog } from "~/api/client";
import { formatDateLong, formatDuration, formatWindow } from "~/lib/dates";
import { formatCents } from "~/lib/money";
import { formatPhone } from "~/lib/phone";
import { serviceMeta } from "~/services/meta";
import type { AnswersSchema, ServiceModule } from "~/services/types";
import { DetailList, PageContainer, StatusHero } from "~/ui/content";
import { FormCard } from "~/ui/FormCard";
import { Badge } from "~/ui/Notice";

import { paymentCaption } from "./price";

const buttonBase =
  "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-control px-5 text-body font-medium transition-colors";

/** Lets a long email wrap after the "@" instead of mid-word. */
function breakableEmail(email: string) {
  const at = email.indexOf("@");
  if (at < 0) return email;
  return (
    <>
      {email.slice(0, at + 1)}
      <wbr />
      {email.slice(at + 1)}
    </>
  );
}

function addressLine(b: Booking) {
  const a = b.address;
  return `${a.street}${a.unit ? ` ${a.unit}` : ""}, ${a.city}, ${a.state} ${a.zip}`;
}

/**
 * Post-submit page (mobile mockups pp. 9–10), built only from the booking the
 * server returned. Request-received bookings get their own headline and no
 * calendar action, since nothing is scheduled yet.
 */
export function Confirmation({
  booking,
  module,
  catalog,
}: {
  booking: Booking;
  module: ServiceModule<AnswersSchema>;
  catalog: Catalog | undefined;
}) {
  const confirmed = booking.status === "confirmed";
  const tz = booking.timezone;
  const amount = booking.quote.amountCents ?? 0;
  const assessment = booking.quote.assessmentRequired === true;
  // biome-ignore lint: answers come back as the same union the module validated.
  const answers = booking.answers as any;
  const phone = catalog?.contactPhone;

  const details = [
    { label: "Service", value: serviceMeta[booking.service].name },
    ...module.detailRows(answers, booking),
    { label: "Visit Length", value: module.visitLength?.(answers) ?? formatDuration(booking.quote.durationMinutes) },
    { label: "Service Address", value: addressLine(booking) },
    { label: confirmed ? "Next Appointment" : "Requested Date", value: formatDateLong(booking.slot.start, tz) },
    { label: "Arrival Window", value: formatWindow(booking.slot.start, booking.slot.end, tz) },
    {
      label: "Special Instructions",
      value: booking.notes || module.specialInstructions?.(answers) || "None at this time",
    },
  ];

  return (
    <PageContainer className="space-y-4">
      <StatusHero
        tone={confirmed ? "confirmed" : "received"}
        title={
          module.confirmationTitle?.(booking) ??
          (confirmed ? "Your Booking Is Confirmed!" : "Your Request Has Been Received")
        }
        subtitle={
          module.confirmationSubtitle ??
          (confirmed
            ? "Thank you for choosing Fidura. We look forward to serving you."
            : "Thank you for choosing Fidura. We'll review your request and contact you to confirm the next steps.")
        }
      />

      <section aria-label="Booking reference" className="grid grid-cols-2 gap-4 rounded-card border border-border bg-surface p-4">
        <div>
          <p className="text-caps text-muted">{confirmed ? "Booking Number" : "Request Number"}</p>
          <p className="font-serif text-h3 font-bold">{booking.reference}</p>
        </div>
        <div className="min-w-0 text-help">
          <p className="text-caps text-muted">Contact</p>
          <p className="font-semibold break-words">{breakableEmail(booking.contact.email)}</p>
          <p className="text-muted">{formatPhone(booking.contact.phone)}</p>
        </div>
      </section>

      <FormCard title="Booking Details">
        <DetailList rows={details} className="-mt-2" />
      </FormCard>

      <FormCard title="Payment Information">
        <div className="flex items-center gap-3 text-help">
          <Lock aria-hidden className="size-5 shrink-0 text-champagne" strokeWidth={1.5} />
          <span className="flex-1 font-semibold">
            {booking.quote.paymentTiming === "in-advance" ? "Billed in advance" : "Pay after service"}
          </span>
          <Badge>{booking.quote.paymentTiming === "in-advance" ? "In advance" : "After service"}</Badge>
        </div>
        <p className="text-help text-muted">
          {paymentCaption(booking.quote)}. Payment is processed according to your agreed service terms.
          {catalog?.demo && " Demo: no payment details were collected."}
        </p>
      </FormCard>

      <FormCard title="Price Summary">
        <div className="flex items-baseline justify-between gap-4 text-help">
          <span>{module.priceSummaryLabel(answers)}</span>
          <span className="font-semibold">{assessment ? "After assessment" : formatCents(amount)}</span>
        </div>
        {assessment ? (
          <p className="text-help text-muted">We'll recommend a care plan and price after your initial assessment.</p>
        ) : (
          <div className="flex items-baseline justify-between rounded-control bg-olive-subtle px-3 py-2.5">
            <span className="font-serif text-h3">
              {booking.quote.period === "per-month"
                ? "Monthly"
                : booking.quote.kind === "final"
                  ? "Total"
                  : booking.quote.kind === "preliminary"
                    ? "Preliminary total"
                    : "Estimated total"}
            </span>
            <span className="font-serif text-h3 font-bold text-olive">{formatCents(amount)}</span>
          </div>
        )}
      </FormCard>

      <FormCard title="What Happens Next?">
        <ol className="space-y-4">
          {module.nextSteps(booking).map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <span
                aria-hidden
                className="grid size-7 shrink-0 place-items-center rounded-full bg-champagne font-serif text-white"
              >
                {i + 1}
              </span>
              <div>
                <p className="font-semibold">{s.title}</p>
                <p className="text-help text-muted">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </FormCard>

      <div className="space-y-3">
        {confirmed && (
          <a
            href={`/api/bookings/${booking.id}/calendar.ics`}
            download={`fidura-${booking.reference}.ics`}
            className={`${buttonBase} bg-olive text-white hover:bg-olive-hover`}
          >
            <CalendarPlus aria-hidden className="size-5" />
            Add to Calendar
          </a>
        )}
        {phone && (
          <a href={`tel:${phone}`} className={`${buttonBase} border border-olive bg-surface text-olive hover:bg-olive-subtle`}>
            <Phone aria-hidden className="size-5" />
            Contact Us
          </a>
        )}
      </div>
    </PageContainer>
  );
}
