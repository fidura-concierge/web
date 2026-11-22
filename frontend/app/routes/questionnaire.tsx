import { data } from "react-router";

import { isServiceSlug, serviceMeta } from "~/services/meta";
import { PageContainer, PageHeading } from "~/ui/content";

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

// The questionnaire itself arrives in F3/F4; this shell keeps homepage links valid.
export default function Questionnaire({ loaderData }: Route.ComponentProps) {
  const meta = serviceMeta[loaderData.slug];
  return (
    <PageContainer>
      <PageHeading title={meta.bookTitle} subtitle="Get an instant estimate. Book online anytime." />
    </PageContainer>
  );
}
