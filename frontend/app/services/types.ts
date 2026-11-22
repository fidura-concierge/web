import type { ComponentType, ReactNode } from "react";
import type { z } from "zod";

import type { Booking, BookingRequest, Catalog, ServiceAnswers, ServiceSlug } from "~/api/client";
import type { DetailRow } from "~/ui/content";
import type { SummaryRow } from "~/ui/pricing";

/** A Zod schema whose output is one service's API answers. */
// biome-ignore lint: Zod's input type varies per service (numbers may be NaN while typing).
export type AnswersSchema = z.ZodType<ServiceAnswers, any>;

export type NextStep = { title: string; body: string };

export type Outcome = "booking" | "request";

/** Extra checkout sections a service adds (e.g. Home Care's care recipient). */
export interface CheckoutExtension {
  /** Extra form fields, merged into the checkout schema. */
  shape: z.ZodRawShape;
  defaults: Record<string, unknown>;
  /** Rendered after "Your Information", numbered from firstStep. */
  Section: ComponentType<{ firstStep: number }>;
  /** How many numbered steps Section adds. */
  steps: number;
  /** Adds the fields to the booking request. */
  toRequest: (values: Record<string, unknown>) => Partial<BookingRequest>;
  /** API field path → form field, for server validation errors. */
  fieldMap: Record<string, string>;
}

/**
 * Everything the shared questionnaire, checkout and confirmation pages need
 * from one service. Each service lives in services/<slug>/.
 */
export interface ServiceModule<S extends AnswersSchema = AnswersSchema> {
  slug: ServiceSlug;
  /** Complete, valid answers. Mirrors the Go validation rules. */
  schema: S;
  /** Initial form values for a fresh questionnaire. */
  defaults: Partial<z.input<S>>;
  /** The questionnaire sections (inside the shared form). */
  Questionnaire: ComponentType<{ catalog: Catalog }>;
  /** Rows of the "Your Estimate" card for the current (maybe incomplete) values. */
  estimateRows: (values: Partial<z.input<S>>) => SummaryRow[];
  /** Shown instead of a price while required answers are missing. */
  incompleteMessage: string;
  /** Service-specific rows of the confirmation's Booking Details. */
  detailRows: (answers: z.output<S>, booking?: Booking) => DetailRow[];
  /** Exact visit length for the confirmation (hourly services); default "About N hours". */
  visitLength?: (answers: z.output<S>) => string;
  /** Notes given in the questionnaire, shown as Special Instructions. */
  specialInstructions?: (answers: z.output<S>) => string | undefined;
  /** "Selected Services" line for the confirmation's price summary. */
  priceSummaryLabel: (answers: z.output<S>) => string;
  /**
   * booking → "Confirm Booking"; request → "Submit Request" (Fidura reviews it
   * before confirming). May depend on the answers.
   */
  outcome: Outcome | ((answers: z.output<S>) => Outcome);
  /** "What Happens Next?" on the confirmation page. */
  nextSteps: (booking: Booking) => NextStep[];
  /** Extra checkout sections, rendered before payment. */
  checkout?: CheckoutExtension;
  /** Confirmation headline (default by status). */
  confirmationTitle?: (booking: Booking) => string;
  /** Optional copy under the confirmation headline. */
  confirmationSubtitle?: ReactNode;
}
