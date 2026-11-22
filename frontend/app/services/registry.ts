import type { ServiceSlug } from "~/api/client";

import { cleaning } from "./cleaning";
import type { AnswersSchema, ServiceModule } from "./types";

/**
 * Services whose online booking is implemented. A service missing here shows
 * its page title and a "not available online yet" note — never a fake form.
 */
const modules: Partial<Record<ServiceSlug, ServiceModule<AnswersSchema>>> = {
  cleaning: cleaning as unknown as ServiceModule<AnswersSchema>,
};

export function serviceModule(slug: ServiceSlug): ServiceModule<AnswersSchema> | undefined {
  return modules[slug];
}
