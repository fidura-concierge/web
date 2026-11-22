import { Navigate, data } from "react-router";

import { useCatalog } from "~/api/queries";
import { Checkout } from "~/booking/Checkout";
import { useDraft } from "~/booking/draft";
import { isServiceSlug, serviceMeta, servicePath } from "~/services/meta";
import { serviceModule } from "~/services/registry";
import { PageContainer } from "~/ui/content";
import { SomethingWentWrong } from "~/ui/errors";

import type { Route } from "./+types/checkout";

export function clientLoader({ params }: Route.ClientLoaderArgs) {
  if (!isServiceSlug(params.slug) || !serviceModule(params.slug)) {
    throw data("Not found", { status: 404 });
  }
  return { slug: params.slug };
}

export function meta({ loaderData }: Route.MetaArgs) {
  return [{ title: loaderData ? `Complete your booking · ${serviceMeta[loaderData.slug].name} · Fidura` : "Fidura" }];
}

export default function CheckoutRoute({ loaderData }: Route.ComponentProps) {
  const { slug } = loaderData;
  const module = serviceModule(slug)!;
  const draft = useDraft(slug);
  const catalog = useCatalog();
  const parsed = module.schema.safeParse(draft.answers);

  // Checkout needs complete answers; otherwise go back and finish them.
  if (!parsed.success) return <Navigate to={servicePath(slug)} replace />;
  if (catalog.error) return <SomethingWentWrong />;
  if (!catalog.data) {
    return (
      <PageContainer>
        <p className="text-help text-muted">Loading…</p>
      </PageContainer>
    );
  }
  return <Checkout module={module} answers={parsed.data} catalog={catalog.data} />;
}
