import type { ServiceSlug } from "~/api/client";
import { type Icon, serviceIcons } from "~/ui/icons";

/** Customer-facing copy for each service, as written in the mobile mockups. */
export type ServiceMeta = {
  slug: ServiceSlug;
  /** Name on the homepage card and in summaries. */
  name: string;
  /** One-line homepage description. */
  tagline: string;
  /** Questionnaire page title. */
  bookTitle: string;
  icon: Icon;
};

export const serviceMeta: Record<ServiceSlug, ServiceMeta> = {
  cleaning: {
    slug: "cleaning",
    name: "Cleaning",
    tagline: "A consistently clean, beautiful home.",
    bookTitle: "Book Your Cleaning Service",
    icon: serviceIcons.cleaning,
  },
  "home-organization": {
    slug: "home-organization",
    name: "Home Organization",
    tagline: "Functional, organized spaces you'll love.",
    bookTitle: "Book Your Home Organization Service",
    icon: serviceIcons["home-organization"],
  },
  "household-management": {
    slug: "household-management",
    name: "Household Management",
    tagline: "Help with everyday details so life runs smoothly.",
    bookTitle: "Book Your Household Management Service",
    icon: serviceIcons["household-management"],
  },
  "home-care": {
    slug: "home-care",
    name: "Home Care / Senior Support",
    tagline: "Compassionate, reliable support for your loved ones.",
    bookTitle: "Book Your Home Care / Senior Support",
    icon: serviceIcons["home-care"],
  },
  "home-watch": {
    slug: "home-watch",
    name: "Home Watch",
    tagline: "Peace of mind while you're away.",
    bookTitle: "Book Your Home Watch Service",
    icon: serviceIcons["home-watch"],
  },
  concierge: {
    slug: "concierge",
    name: "Concierge Services",
    tagline: "Personalized assistance for a more convenient life.",
    bookTitle: "Book Your Concierge Service",
    icon: serviceIcons.concierge,
  },
};

/** Approved homepage reading order (mobile page 1 / master guide Prompt 03). */
export const homepageOrder: readonly ServiceSlug[] = [
  "cleaning",
  "home-organization",
  "home-care",
  "home-watch",
  "household-management",
  "concierge",
];

export function isServiceSlug(value: string | undefined): value is ServiceSlug {
  return value !== undefined && Object.hasOwn(serviceMeta, value);
}

export const servicePath = (slug: ServiceSlug) => `/services/${slug}`;
