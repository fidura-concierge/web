import type { ServiceSlug } from "~/api/client";

import { cleaning } from "./cleaning";
import { concierge } from "./concierge";
import { homeCare } from "./home-care";
import { homeOrganization } from "./home-organization";
import { homeWatch } from "./home-watch";
import { householdManagement } from "./household-management";
import type { ServiceModule } from "./types";

const modules = {
  cleaning,
  "home-organization": homeOrganization,
  "household-management": householdManagement,
  "home-care": homeCare,
  "home-watch": homeWatch,
  concierge,
} satisfies Record<ServiceSlug, unknown>;

/** The module for a service. Each is typed by its own schema; the shared pages see the general shape. */
export function serviceModule(slug: ServiceSlug): ServiceModule {
  return modules[slug] as unknown as ServiceModule;
}
