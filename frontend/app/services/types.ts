import type { ComponentType, ReactNode } from "react";
import type { z } from "zod";

import type { Booking, BookingRequest, Catalog, ServiceAnswers, ServiceSlug } from "~/api/client";
import type { Row } from "~/ui/content";

/** A Zod schema whose output is one service's API answers. */
// biome-ignore lint: Zod's input type varies per service (numbers may be NaN while typing).
type AnswersSchema = z.ZodType<ServiceAnswers, any>;

/**
 * Compile-time equality, used as `true satisfies Same<z.output<typeof schema>, Schemas["…Answers"]>`
 * so each schema's output stays exactly the API's answers type.
 */
export type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

type NextStep = { title: string; body: string };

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
 * from one service. Each service lives in services/<slug>.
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
  estimateRows: (values: Partial<z.input<S>>, catalog: Catalog) => Row[];
  /** Shown instead of a price while required answers are missing. */
  incompleteMessage: string;
  /** Service-specific rows of the confirmation's Booking Details. */
  detailRows: (answers: z.output<S>, booking: Booking, catalog: Catalog) => Row[];
  /** Exact visit length for the confirmation (hourly services); default "About N hours". */
  visitLength?: (answers: z.output<S>) => string;
  /** Notes given in the questionnaire, shown as Special Instructions. */
  specialInstructions?: (answers: z.output<S>) => string | undefined;
  /** "Selected Services" line for the confirmation's price summary. */
  priceSummaryLabel: (answers: z.output<S>, catalog: Catalog) => string;
  /**
   * Whether Fidura reviews the request before confirming it ("Submit Request"
   * instead of "Confirm Booking"). Mirrors the Go NeedsReview rules; default no.
   */
  needsReview?: (answers: z.output<S>, catalog: Catalog) => boolean;
  /** "What Happens Next?" on the confirmation page. */
  nextSteps: (booking: Booking) => NextStep[];
  /** Extra checkout sections, rendered before payment. */
  checkout?: CheckoutExtension;
  /** Confirmation headline (default by status). */
  confirmationTitle?: string;
  /** Optional copy under the confirmation headline. */
  confirmationSubtitle?: ReactNode;
}
