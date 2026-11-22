import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight } from "lucide-react";
import { useEffect } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { useNavigate } from "react-router";

import { ApiError, type Catalog } from "~/api/client";
import { useQuote } from "~/api/queries";
import { servicePath } from "~/services/meta";
import type { AnswersSchema, ServiceModule } from "~/services/types";
import { Button } from "~/ui/Button";
import { EstimateCard } from "~/ui/pricing";

import { useDraft, useDraftStore } from "./draft";
import { estimateDisplay } from "./price";

type Props = { module: ServiceModule<AnswersSchema>; catalog: Catalog };

/**
 * Shared questionnaire shell: the service's sections, the live "Your
 * Estimate" card at the end, and "Continue to Booking". Answers are saved as
 * they change so Back and refresh keep them.
 */
export function QuestionnaireForm({ module, catalog }: Props) {
  const { slug } = module;
  const draft = useDraft(slug);
  const setAnswers = useDraftStore((s) => s.setAnswers);
  const navigate = useNavigate();

  const methods = useForm({
    // biome-ignore lint: form values are the service's own (loosely typed here, strictly in each module).
    defaultValues: { ...module.defaults, ...draft.answers } as any,
    resolver: zodResolver(module.schema),
    mode: "onTouched",
  });
  const values = useWatch({ control: methods.control });

  useEffect(() => {
    setAnswers(slug, values as Record<string, unknown>);
  }, [slug, values, setAnswers]);

  const parsed = module.schema.safeParse(values);
  const quote = useQuote(parsed.success ? parsed.data : undefined);
  const zipNotServed = quote.error instanceof ApiError && quote.error.problem.code === "zip_not_served";

  const onSubmit = methods.handleSubmit((answers) => {
    if (zipNotServed) {
      methods.setError("zip", { message: "We don't serve this ZIP code yet." }, { shouldFocus: true });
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
          rows={module.estimateRows(values)}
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
