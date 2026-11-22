import { Sparkle } from "lucide-react";
import { useEffect } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";

import type { Catalog } from "~/api/client";
import { formatCentsShort } from "~/lib/money";
import { ChoicePills, TileGroup } from "~/ui/choices";
import { Disclosure } from "~/ui/Disclosure";
import { Checkbox, SelectField, TextField } from "~/ui/fields";
import { FormCard } from "~/ui/FormCard";
import { ICON_STROKE } from "~/ui/icons";
import { Notice } from "~/ui/Notice";

import {
  addOnOptions,
  bedroomOptions,
  cleaningTypeOptions,
  frequencyOptions,
  fullBathroomOptions,
  halfBathroomOptions,
  homeTypeOptions,
  levelOptions,
  petOptions,
} from "./options";
import { type CleaningForm, rotatingDeepEligible } from "./schema";

/** "" or junk → NaN so validation reports it; "2,000" → 2000. */
export const toNumber = (v: unknown) =>
  v === "" || v === null || v === undefined ? Number.NaN : Number(String(v).replace(/[,\s]/g, ""));

export function CleaningQuestionnaire({ catalog }: { catalog: Catalog }) {
  const { control, register, setValue, getValues, formState } = useFormContext<CleaningForm>();
  const errors = formState.errors;
  const [type, frequency] = useWatch({ control, name: ["cleaningType", "frequency"] });
  const eligible = rotatingDeepEligible(type, frequency);
  const addOnsEnabled = catalog.cleaning.addOnsEnabled;

  // Switching to an ineligible type or frequency removes the upgrade and its charge.
  useEffect(() => {
    if (!eligible && getValues("rotatingDeepCleaning")) {
      setValue("rotatingDeepCleaning", false, { shouldDirty: true });
    }
  }, [eligible, getValues, setValue]);

  // Add-ons switched off in the catalog: never submit stale selections.
  useEffect(() => {
    if (!addOnsEnabled && (getValues("addOns") ?? []).length > 0) {
      setValue("addOns", [], { shouldDirty: true });
    }
  }, [addOnsEnabled, getValues, setValue]);

  const number = { setValueAs: toNumber };

  return (
    <>
      <FormCard title="Cleaning Service">
        <Controller
          control={control}
          name="cleaningType"
          render={({ field, fieldState }) => (
            <TileGroup
              legend="Cleaning Service"
              options={cleaningTypeOptions}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              inputRef={field.ref}
              error={fieldState.error?.message}
            />
          )}
        />
      </FormCard>

      <Notice>First appointment? We recommend starting with a Deep Cleaning for a more thorough refresh.</Notice>

      <FormCard title="How Often Would You Like Service?">
        <Controller
          control={control}
          name="frequency"
          render={({ field, fieldState }) => (
            <ChoicePills
              legend="How often would you like service?"
              options={frequencyOptions}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              inputRef={field.ref}
              error={fieldState.error?.message}
            />
          )}
        />
        {eligible && (
          <div className="rounded-control border border-champagne/50 bg-champagne-subtle/40 p-4">
            <div className="flex items-start gap-2">
              <Checkbox
                className="min-w-0 flex-1"
                label={<span className="font-semibold">Add Rotating Deep Cleaning</span>}
                description={
                  <span className="text-caps font-semibold tracking-[0.06em] text-champagne-strong uppercase">
                    Optional upgrade · Weekly &amp; Biweekly only
                  </span>
                }
                {...register("rotatingDeepCleaning")}
              />
              <Sparkle aria-hidden strokeWidth={ICON_STROKE} className="mt-1 size-6 shrink-0 text-champagne" />
            </div>
            <h3 className="mt-3 text-body font-bold">A Deeper Clean, One Area at a Time.</h3>
            <p className="mt-1 text-help text-muted">
              Each visit includes regular cleaning of your home, plus extra detailed cleaning in a different area.
            </p>
            <div className="mt-3 border-t border-border">
              <Disclosure summary="What's Included? Learn More" expandedSummary="Hide Details">
                <div className="space-y-2 text-help text-muted">
                  <p>
                    Your whole home receives regular Standard Cleaning at every visit. One designated area receives
                    additional deep-cleaning attention during each appointment.
                  </p>
                  <p>
                    <span className="font-semibold text-charcoal">Biweekly:</span> Each area goes through one complete
                    rotation over the year.
                  </p>
                  <p>
                    <span className="font-semibold text-charcoal">Weekly:</span> Each area goes through two complete
                    rotations over the year.
                  </p>
                  <p className="font-semibold text-charcoal">
                    This does not mean a full-home deep cleaning at every visit.
                  </p>
                </div>
              </Disclosure>
            </div>
            <p className="mt-2 rounded-control bg-champagne-subtle px-3 py-2 text-help text-champagne-strong">
              Additional cost per visit: +{formatCentsShort(catalog.cleaning.rotatingDeepPerVisitCents)} · reflected in
              your estimate when selected
            </p>
          </div>
        )}
      </FormCard>

      <FormCard title="Tell Us About Your Home">
        <div className="grid grid-cols-2 gap-x-3 gap-y-4">
          <TextField
            label="Square Footage"
            inputMode="numeric"
            autoComplete="off"
            placeholder="e.g. 2,000"
            error={errors.squareFeet?.message}
            {...register("squareFeet", number)}
          />
          <SelectField
            label="Home Type"
            placeholder="Select"
            options={homeTypeOptions}
            error={errors.homeType?.message}
            {...register("homeType")}
          />
          <SelectField
            label="Bedrooms"
            placeholder="Select"
            options={bedroomOptions}
            error={errors.bedrooms?.message}
            {...register("bedrooms", number)}
          />
          <SelectField
            label="Full Bathrooms"
            placeholder="Select"
            options={fullBathroomOptions}
            error={errors.fullBathrooms?.message}
            {...register("fullBathrooms", number)}
          />
          <SelectField
            label="Half Bathrooms"
            placeholder="Select"
            options={halfBathroomOptions}
            error={errors.halfBathrooms?.message}
            {...register("halfBathrooms", number)}
          />
          <SelectField
            label="Home Levels"
            placeholder="Select"
            options={levelOptions}
            error={errors.homeLevels?.message}
            {...register("homeLevels", number)}
          />
          <SelectField
            label="Pets"
            placeholder="Select"
            options={petOptions}
            error={errors.pets?.message}
            {...register("pets")}
          />
          <TextField
            label="ZIP Code"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={5}
            placeholder="e.g. 92067"
            error={errors.zip?.message}
            {...register("zip")}
          />
        </div>
      </FormCard>

      {addOnsEnabled && (
        <FormCard title="Optional Add-Ons" description="Personalize your cleaning with additional services.">
          <Controller
            control={control}
            name="addOns"
            render={({ field }) => (
              <TileGroup
                multiple
                columns={1}
                legend="Optional add-ons"
                options={addOnOptions}
                value={field.value ?? []}
                onChange={field.onChange}
                onBlur={field.onBlur}
                inputRef={field.ref}
              />
            )}
          />
        </FormCard>
      )}
    </>
  );
}
