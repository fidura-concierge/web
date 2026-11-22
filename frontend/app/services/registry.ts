import type { ServiceSlug } from "~/api/client";

import { cleaning } from "./cleaning";
import { concierge } from "./concierge";
import { homeCare } from "./home-care";
import { homeOrganization } from "./home-organization";
import { homeWatch } from "./home-watch";
import { householdManagement } from "./household-management";
import type { AnswersSchema, ServiceModule } from "./types";

/**
 * Services whose online booking is implemented (all six). A service missing
 * here shows its page title and a "not available online yet" note — never a
 * fake form.
 */
const modules: Partial<Record<ServiceSlug, ServiceModule<AnswersSchema>>> = {
  cleaning: cleaning as unknown as ServiceModule<AnswersSchema>,
  "home-organization": homeOrganization as unknown as ServiceModule<AnswersSchema>,
  "household-management": householdManagement as unknown as ServiceModule<AnswersSchema>,
  "home-care": homeCare as unknown as ServiceModule<AnswersSchema>,
  "home-watch": homeWatch as unknown as ServiceModule<AnswersSchema>,
  concierge: concierge as unknown as ServiceModule<AnswersSchema>,
};

export function serviceModule(slug: ServiceSlug): ServiceModule<AnswersSchema> | undefined {
  return modules[slug];
}
