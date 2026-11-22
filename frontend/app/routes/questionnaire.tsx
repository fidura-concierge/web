import { data } from "react-router";

import { useCatalog } from "~/api/queries";
import { QuestionnaireForm } from "~/booking/QuestionnaireForm";
import { isServiceSlug, serviceMeta } from "~/services/meta";
import { serviceModule } from "~/services/registry";
import { PageContainer, PageHeading } from "~/ui/content";
import { SomethingWentWrong } from "~/ui/errors";
import { Notice } from "~/ui/Notice";

import type { Route } from "./+types/questionnaire";

export function clientLoader({ params }: Route.ClientLoaderArgs) {
  if (!isServiceSlug(params.slug)) {
    throw data("Not found", { status: 404 });
  }
  return { slug: params.slug };
}

export function meta({ loaderData }: Route.MetaArgs) {
  return [{ title: loaderData ? `${serviceMeta[loaderData.slug].bookTitle} · Fidura` : "Fidura" }];
}

export default function Questionnaire({ loaderData }: Route.ComponentProps) {
  const { slug } = loaderData;
  const meta = serviceMeta[slug];
  const module = serviceModule(slug);
  const catalog = useCatalog();
  const bookable = catalog.data?.services.find((s) => s.slug === slug)?.bookable;

  if (catalog.error) return <SomethingWentWrong />;

  return (
    <PageContainer>
      <PageHeading
        title={meta.bookTitle}
        subtitle={module && bookable !== false ? "Get an instant estimate. Book online anytime." : undefined}
      />
      {!module || bookable === false ? (
        <Notice>Online booking for {meta.name} isn't available yet.</Notice>
      ) : catalog.data ? (
        // Keyed by slug so switching services starts a fresh form.
        <QuestionnaireForm key={slug} module={module} catalog={catalog.data} />
      ) : (
        <p className="text-help text-muted">Loading…</p>
      )}
    </PageContainer>
  );
}
