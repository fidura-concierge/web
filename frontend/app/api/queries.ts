import { QueryClient, keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";

import {
  ApiError,
  type BookingRequest,
  type ServiceAnswers,
  type ServiceSlug,
  api,
  unwrap,
} from "./client";

/** One client for the SPA. Client errors (4xx) aren't retried. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failures, error) => !(error instanceof ApiError && error.status < 500) && failures < 2,
      refetchOnWindowFocus: false,
    },
  },
});

export const queryKeys = {
  catalog: ["catalog"] as const,
  quote: (answers: ServiceAnswers | undefined, slotStart: string | undefined) => ["quote", answers, slotStart] as const,
  availability: (service: ServiceSlug, zip: string) => ["availability", service, zip] as const,
  booking: (id: string) => ["booking", id] as const,
};

/** Services and public configuration; fixed while the server runs. */
export function useCatalog() {
  return useQuery({
    queryKey: queryKeys.catalog,
    queryFn: async ({ signal }) => unwrap(await api.GET("/catalog", { signal })),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

/** Returns `value` once it has stopped changing for `ms`. */
function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

/**
 * Prices complete answers. Without a slot the server returns a range; with
 * one, a single amount. Input is debounced; the latest answers always win
 * because each set of answers is its own cache entry.
 */
export function useQuote(answers: ServiceAnswers | undefined, slotStart?: string) {
  const key = useDebounced(JSON.stringify([answers ?? null, slotStart ?? null]), 300);
  const [debouncedAnswers, debouncedSlot] = useMemo(() => JSON.parse(key) as [ServiceAnswers | null, string | null], [key]);
  return useQuery({
    queryKey: queryKeys.quote(debouncedAnswers ?? undefined, debouncedSlot ?? undefined),
    queryFn: async ({ signal }) =>
      unwrap(
        await api.POST("/quotes", {
          body: { answers: debouncedAnswers!, ...(debouncedSlot ? { slotStart: debouncedSlot } : {}) },
          signal,
        }),
      ),
    enabled: debouncedAnswers !== null,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

/** Arrival windows for the next two weeks. */
export function useAvailability(service: ServiceSlug, zip: string | undefined) {
  return useQuery({
    queryKey: queryKeys.availability(service, zip ?? ""),
    queryFn: async ({ signal }) =>
      unwrap(await api.GET("/availability", { params: { query: { service, zip: zip!, days: 14 } }, signal })),
    enabled: !!zip,
    staleTime: 30_000,
  });
}

export function useCreateBooking() {
  return useMutation({
    mutationFn: async ({ body, idempotencyKey }: { body: BookingRequest; idempotencyKey: string }) =>
      unwrap(await api.POST("/bookings", { body, params: { header: { "Idempotency-Key": idempotencyKey } } })),
  });
}

/** A booking by ID. Bookings don't change in this PoC, so it's never refetched. */
export function useBooking(id: string) {
  return useQuery({
    queryKey: queryKeys.booking(id),
    queryFn: async ({ signal }) => unwrap(await api.GET("/bookings/{bookingId}", { params: { path: { bookingId: id } }, signal })),
    staleTime: Number.POSITIVE_INFINITY,
  });
}
