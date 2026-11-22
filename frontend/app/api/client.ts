import createClient from "openapi-fetch";

import type { components, paths } from "./schema";

/** Typed client for the Go backend. Same origin: `/api` is proxied in dev and prod. */
export const api = createClient<paths>({
  // Absolute so Request() also works outside a browser document (tests).
  baseUrl: typeof window === "undefined" ? "/api" : `${window.location.origin}/api`,
  // Look fetch up per call so tests can stub it.
  fetch: (request) => globalThis.fetch(request),
});

export type Schemas = components["schemas"];
export type Catalog = Schemas["Catalog"];
export type ServiceSlug = Schemas["ServiceSlug"];
export type Problem = Schemas["Problem"];
export type FieldError = Schemas["FieldError"];
export type ServiceAnswers = Schemas["ServiceAnswers"];
export type CleaningAnswers = Schemas["CleaningAnswers"];
export type Quote = Schemas["Quote"];
export type QuoteKind = Schemas["QuoteKind"];
export type Availability = Schemas["Availability"];
export type Slot = Schemas["Slot"];
export type BookingRequest = Schemas["BookingRequest"];
export type Booking = Schemas["Booking"];

/** Thrown by query helpers when the API answers with a problem document. */
export class ApiError extends Error {
  readonly problem: Problem;

  constructor(problem: Problem) {
    super(problem.detail ?? problem.title);
    this.name = "ApiError";
    this.problem = problem;
  }

  get status(): number {
    return this.problem.status;
  }
}

/**
 * Unwraps an openapi-fetch result: returns data, or throws ApiError
 * (falling back to a generic problem when the body isn't problem JSON).
 */
export function unwrap<T>(result: { data?: T; error?: unknown; response: Response }): T {
  if (result.data !== undefined) return result.data;
  const err = result.error;
  if (err && typeof err === "object" && "code" in err && "status" in err) {
    throw new ApiError(err as Problem);
  }
  throw new ApiError({
    type: "about:blank",
    title: "Request failed",
    status: result.response.status,
    code: "unexpected_response",
  });
}
