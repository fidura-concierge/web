import { ArrowRight } from "lucide-react";
import { Link } from "react-router";

import { homepageOrder, serviceMeta, servicePath } from "~/services/meta";
import { ICON_STROKE } from "~/ui/icons";

export function meta() {
  return [
    { title: "Fidura Concierge & Care Group" },
    {
      name: "description",
      content: "Dependable, personalized home services. Select a service for an instant estimate and book online.",
    },
  ];
}

export default function Home() {
  return (
    <main>
      <section className="relative isolate overflow-hidden">
        <picture>
          <source
            type="image/webp"
            srcSet="/images/home-hero-800.webp 800w, /images/home-hero-1600.webp 1600w"
            sizes="100vw"
          />
          <img
            src="/images/home-hero-800.jpg"
            alt="A warm living room with a fireplace; in the background a caregiver serves tea to an older couple."
            width={800}
            height={450}
            fetchPriority="high"
            className="absolute inset-0 -z-20 h-full w-full object-cover object-[18%_center]"
          />
        </picture>
        {/* Darkens the top of the photo so the white headline stays readable. */}
        <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-b from-charcoal/65 via-charcoal/25 to-transparent" />
        <div className="mx-auto flex min-h-72 max-w-[480px] flex-col px-4 pt-7 pb-8 text-white [text-shadow:0_1px_10px_rgb(0_0_0/0.5)]">
          <h1 className="max-w-[18rem] text-hero font-normal">A Beautifully Managed Life.</h1>
          <p className="mt-3 max-w-[20rem] text-body text-white">Select a service below for an instant estimate and book.</p>
        </div>
      </section>

      <section aria-labelledby="our-services" className="mx-auto max-w-[480px] px-4 pt-6 pb-12">
        <h2 id="our-services" className="text-center text-h2 font-bold">
          Our Services
        </h2>
        <ul className="mt-4 space-y-3">
          {homepageOrder.map((slug) => {
            const { name, tagline, icon: Icon } = serviceMeta[slug];
            return (
              <li key={slug}>
                <Link
                  to={servicePath(slug)}
                  className="flex min-h-20 items-center gap-4 rounded-card border border-border bg-surface px-4 py-3 transition-colors hover:border-control"
                >
                  <Icon aria-hidden strokeWidth={1.25} className="size-11 shrink-0 text-olive" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-serif text-lg leading-snug font-bold">{name}</span>
                    <span className="block text-help text-muted">{tagline}</span>
                  </span>
                  <ArrowRight aria-hidden strokeWidth={ICON_STROKE} className="size-5 shrink-0 text-olive" />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
