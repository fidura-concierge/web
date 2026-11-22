import type { UseQueryResult } from "@tanstack/react-query";

import { ApiError, type Quote, type QuoteKind } from "~/api/client";
import { formatCents, formatCentsShort, formatRange } from "~/lib/money";
import type { PriceDisplay } from "~/ui/pricing";

export const ZIP_NOT_SERVED = "We don't serve this ZIP code yet.";
const ASSESSMENT_CAPTION = "We'll recommend a care plan and price after an initial assessment.";

/** Whether a quote failed because the ZIP code is outside the service area. */
export function isZipNotServed(error: unknown): boolean {
  return error instanceof ApiError && error.problem.code === "zip_not_served";
}

/** Adds "From " to starting prices and " / month" to plans. */
function decorate(q: Quote, amount: string): string {
  return `${q.startingAt ? "From " : ""}${amount}${q.period === "per-month" ? " / month" : ""}`;
}

/** A range, or a single amount when it can't vary (monthly plans). */
function rangeText(q: Quote): string {
  const r = q.range!;
  return decorate(q, r.lowCents === r.highCents ? formatCentsShort(r.lowCents) : formatRange(r.lowCents, r.highCents));
}

/** "No charge today" / "Billed in advance" for a quote. */
export function paymentCaption(q: Pick<Quote, "paymentTiming" | "dueTodayCents">): string {
  if (q.paymentTiming === "in-advance") return "Billed in advance";
  return q.dueTodayCents === 0 ? "No charge today" : `${formatCents(q.dueTodayCents)} due today`;
}

/** Checkout price heading by how firm the price is. */
function checkoutLabel(kind: QuoteKind | undefined): string {
  switch (kind) {
    case "final":
      return "Your final price";
    case "preliminary":
      return "Preliminary estimate";
    default:
      return "Your estimated price";
  }
}

function problemDisplay(error: unknown, label: string, refetch: () => void): PriceDisplay {
  if (isZipNotServed(error)) return { status: "unavailable", label, message: ZIP_NOT_SERVED };
  return { status: "error", label, message: "We couldn't load a price.", onRetry: refetch };
}

/** The questionnaire's "Your Estimate" price box. */
export function estimateDisplay(
  quote: UseQueryResult<Quote>,
  complete: boolean,
  incompleteMessage: string,
): PriceDisplay {
  const label = "Estimated price range";
  if (!complete) return { status: "incomplete", label, message: incompleteMessage };
  if (quote.error && !quote.isFetching) return problemDisplay(quote.error, label, () => void quote.refetch());
  const q = quote.data;
  if (!q?.range) return { status: "loading", label };
  if (q.assessmentRequired) {
    return { status: "ready", label: "Price", amount: "After assessment", caption: ASSESSMENT_CAPTION };
  }
  return {
    status: "ready",
    label: q.range.lowCents === q.range.highCents ? "Plan price" : label,
    amount: rangeText(q),
    caption: q.period === "per-month" ? "Billed monthly in advance" : `Transparent pricing · ${paymentCaption(q)}`,
  };
}

/** The checkout's compact price card. Before a slot is chosen it shows the range. */
export function checkoutDisplay(
  rangeQuote: UseQueryResult<Quote>,
  slotQuote: UseQueryResult<Quote>,
  hasSlot: boolean,
): PriceDisplay {
  if (!hasSlot) {
    const q = rangeQuote.data;
    const label = "Your estimated price";
    return q?.range
      ? {
          status: "ready",
          label,
          amount: q.assessmentRequired ? "After assessment" : rangeText(q),
          caption: "Choose a date and arrival window to see your exact price.",
        }
      : { status: "incomplete", label, message: "Choose a date and arrival window to see your price." };
  }
  const label = checkoutLabel(slotQuote.data?.kind);
  if (slotQuote.error && !slotQuote.isFetching) return problemDisplay(slotQuote.error, label, () => void slotQuote.refetch());
  const q = slotQuote.data;
  if (q?.amountCents === undefined || slotQuote.isPlaceholderData) return { status: "loading", label };
  if (q.assessmentRequired) return { status: "ready", label, amount: "After assessment", caption: ASSESSMENT_CAPTION };
  return {
    status: "ready",
    label,
    amount: decorate(q, formatCents(q.amountCents)),
    caption:
      q.period === "per-month"
        ? "Billed monthly in advance, starting with your first visit."
        : q.kind === "preliminary"
          ? "Preliminary estimate — subject to care assessment."
          : "Updates automatically if your appointment changes.",
  };
}
