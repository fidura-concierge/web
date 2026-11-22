import type { UseQueryResult } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";

import { ApiError, type Quote } from "~/api/client";

import { checkoutDisplay, estimateDisplay, paymentCaption } from "./price";

const range: Quote = {
  kind: "estimate",
  range: { lowCents: 20000, highCents: 24000 },
  period: "per-visit",
  paymentTiming: "after-service",
  dueTodayCents: 0,
  durationMinutes: 180,
};
const amount: Quote = { ...range, kind: "final", range: undefined, amountCents: 23500 };

function q(partial: Partial<UseQueryResult<Quote>>): UseQueryResult<Quote> {
  return { data: undefined, error: null, isFetching: false, isPlaceholderData: false, refetch: async () => ({}), ...partial } as UseQueryResult<Quote>;
}

describe("estimateDisplay", () => {
  it("asks for answers before showing a price", () => {
    expect(estimateDisplay(q({ data: range }), false, "Answer the questions")).toMatchObject({
      status: "incomplete",
      message: "Answer the questions",
    });
  });

  it("shows the range with payment timing", () => {
    expect(estimateDisplay(q({ data: range }), true, "")).toEqual({
      status: "ready",
      label: "Estimated price range",
      amount: "$200 – $240",
      caption: "Transparent pricing · No charge today",
    });
  });

  it("says when a ZIP code isn't served", () => {
    const error = new ApiError({ title: "x", status: 422, code: "zip_not_served" });
    expect(estimateDisplay(q({ error }), true, "")).toMatchObject({ status: "unavailable" });
  });
});

describe("checkoutDisplay", () => {
  it("shows the questionnaire range until a window is chosen", () => {
    expect(checkoutDisplay(q({ data: range }), q({}), false)).toMatchObject({
      status: "ready",
      label: "Your estimated price",
      amount: "$200 – $240",
    });
  });

  it("shows the exact amount for the chosen window", () => {
    expect(checkoutDisplay(q({ data: range }), q({ data: amount }), true)).toMatchObject({
      status: "ready",
      label: "Your final price",
      amount: "$235.00",
    });
  });

  it("never shows a stale amount while a new one loads", () => {
    expect(checkoutDisplay(q({ data: range }), q({ data: amount, isPlaceholderData: true }), true)).toMatchObject({
      status: "loading",
    });
  });
});

describe("labels", () => {
  it("names prices by how firm they are", () => {
    const label = (kind: Quote["kind"]) => checkoutDisplay(q({}), q({ data: { ...amount, kind } }), true).label;
    expect([label("final"), label("estimate"), label("preliminary")]).toEqual([
      "Your final price",
      "Your estimated price",
      "Preliminary estimate",
    ]);
  });

  it("describes payment timing", () => {
    expect(paymentCaption({ paymentTiming: "after-service", dueTodayCents: 0 })).toBe("No charge today");
    expect(paymentCaption({ paymentTiming: "in-advance", dueTodayCents: 13900 })).toBe("Billed in advance");
  });
});
