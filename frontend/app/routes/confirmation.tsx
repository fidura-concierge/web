import { useEffect } from "react";
import { data, useLocation, useNavigate } from "react-router";

import { ApiError } from "~/api/client";
import { useBooking, useCatalog } from "~/api/queries";
import { Confirmation } from "~/booking/Confirmation";
import { useDraftStore } from "~/booking/draft";
import { isServiceSlug } from "~/services/meta";
import { serviceModule } from "~/services/registry";
import { PageContainer } from "~/ui/content";
import { NotFound, SomethingWentWrong } from "~/ui/errors";

import type { Route } from "./+types/confirmation";

export function clientLoader({ params }: Route.ClientLoaderArgs) {
  if (!isServiceSlug(params.slug) || !serviceModule(params.slug)) {
    throw data("Not found", { status: 404 });
  }
  return { slug: params.slug, bookingId: params.bookingId };
}

export function meta() {
  return [{ title: "Your booking · Fidura" }];
}

/** Loads the booking from the server by ID, so it survives refresh and direct visits. */
export default function ConfirmationRoute({ loaderData }: Route.ComponentProps) {
  const booking = useBooking(loaderData.bookingId);
  const catalog = useCatalog();
  const location = useLocation();
  const navigate = useNavigate();
  const clearDraft = useDraftStore((s) => s.clear);

  // Arriving straight from checkout: the booking is done, so forget its draft.
  const justBooked = (location.state as { justBooked?: boolean } | null)?.justBooked;
  useEffect(() => {
    if (justBooked) {
      clearDraft(loaderData.slug);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [justBooked, clearDraft, loaderData.slug, navigate, location.pathname]);

  if (booking.error) {
    return booking.error instanceof ApiError && booking.error.status < 500 ? <NotFound /> : <SomethingWentWrong />;
  }
  if (!booking.data) {
    return (
      <PageContainer>
        <p className="text-help text-muted">Loading your booking…</p>
      </PageContainer>
    );
  }
  const module = serviceModule(booking.data.service);
  if (!module) return <SomethingWentWrong />;
  return <Confirmation booking={booking.data} module={module} catalog={catalog.data} />;
}
