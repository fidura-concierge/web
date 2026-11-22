import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight } from "lucide-react";
import { useEffect, useMemo } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { useNavigate } from "react-router";

import type { Catalog } from "~/api/client";
import { useQuote } from "~/api/queries";
import { servicePath } from "~/services/meta";
import type { ServiceModule } from "~/services/types";
import { Button } from "~/ui/Button";
import { EstimateCard } from "~/ui/pricing";

import { useDraftStore } from "./draft";
import { ZIP_NOT_SERVED, estimateDisplay, isZipNotServed } from "./price";

type Props = { module: ServiceModule; catalog: Catalog };

/**
 * Shared questionnaire shell: the service's sections, the live "Your
 * Estimate" card at the end, and "Continue to Booking". Answers are saved as
 * they change so Back and refresh keep them.
 */
export function QuestionnaireForm({ module, catalog }: Props) {
  const { slug } = module;
  const setAnswers = useDraftStore((s) => s.setAnswers);
  const navigate = useNavigate();

  const methods = useForm({
    // Saved answers only seed the form (no subscription: the form owns them from here on).
    // biome-ignore lint: form values are the service's own (loosely typed here, strictly in each module).
    defaultValues: { ...module.defaults, ...useDraftStore.getState().drafts[slug]?.answers } as any,
    resolver: zodResolver(module.schema),
    mode: "onTouched",
  });
  const values = useWatch({ control: methods.control });

  useEffect(() => {
    setAnswers(slug, values as Record<string, unknown>);
  }, [slug, values, setAnswers]);

  const parsed = useMemo(() => module.schema.safeParse(values), [module, values]);
  const quote = useQuote(parsed.success ? parsed.data : undefined);

  const onSubmit = methods.handleSubmit((answers) => {
    if (isZipNotServed(quote.error)) {
      methods.setError("zip", { message: ZIP_NOT_SERVED }, { shouldFocus: true });
      return;
    }
    setAnswers(slug, answers as Record<string, unknown>);
    navigate(`${servicePath(slug)}/checkout`);
  });

  const Questionnaire = module.Questionnaire;
  return (
    <FormProvider {...methods}>
      <form noValidate onSubmit={onSubmit} className="space-y-4">
        <Questionnaire catalog={catalog} />
        <EstimateCard
          rows={module.estimateRows(values, catalog)}
          price={estimateDisplay(quote, parsed.success, module.incompleteMessage)}
          note="This is an estimate. Your exact service price will be confirmed before booking."
        />
        <Button type="submit" block trailing={<ArrowRight aria-hidden className="size-5" />}>
          Continue to Booking
        </Button>
      </form>
    </FormProvider>
  );
}
