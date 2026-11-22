// Component gallery: every building block in its states, at phone width.
// Dev-only (see routes.ts). Sample text mirrors the mockups.
import { ArrowRight, Box, House, Sparkle, Sparkles, Wrench } from "lucide-react";
import { type ReactNode, useState } from "react";

import { Button } from "~/ui/Button";
import { ChoicePills, TileGroup } from "~/ui/choices";
import { DetailList, PageContainer, StatusHero } from "~/ui/content";
import { Disclosure } from "~/ui/Disclosure";
import { Checkbox, SelectField, TextAreaField, TextField } from "~/ui/fields";
import { FormCard } from "~/ui/FormCard";
import { serviceIcons } from "~/ui/icons";
import { Badge, DemoBadge, Notice } from "~/ui/Notice";
import { EstimateCard, PriceCard } from "~/ui/pricing";

export function meta() {
  return [{ title: "UI gallery · Fidura" }];
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="border-b border-border pb-1 font-sans text-caps font-bold tracking-[0.12em] text-muted uppercase">
        {title}
      </h2>
      {children}
    </section>
  );
}

const swatches = [
  ["olive", "bg-olive"],
  ["olive-subtle", "bg-olive-subtle"],
  ["champagne", "bg-champagne"],
  ["champagne-strong", "bg-champagne-strong"],
  ["champagne-subtle", "bg-champagne-subtle"],
  ["charcoal", "bg-charcoal"],
  ["muted", "bg-muted"],
  ["ivory", "bg-ivory"],
  ["border", "bg-border"],
  ["control", "bg-control"],
] as const;

type CleaningType = "standard" | "deep" | "move" | "construction";
type Frequency = "one-time" | "weekly" | "biweekly" | "monthly";
type AddOn = "oven" | "fridge" | "windows";

const sampleRows = [
  { label: "Service", value: "Standard Cleaning" },
  { label: "Frequency", value: "Biweekly" },
  { label: "Home Size", value: "2,000 sq. ft." },
];

export default function DevUI() {
  const [cleaning, setCleaning] = useState<CleaningType | undefined>("standard");
  const [frequency, setFrequency] = useState<Frequency | undefined>("biweekly");
  const [hours, setHours] = useState<string | undefined>("3");
  const [addOns, setAddOns] = useState<AddOn[]>(["fridge"]);
  const [agree, setAgree] = useState(false);
  const [loading, setLoading] = useState(false);

  return (
    <PageContainer className="space-y-10">
      <div>
        <h1 className="text-h1 font-bold">UI gallery</h1>
        <p className="text-help text-muted">Building blocks and states. Dev only.</p>
      </div>

      <Section title="Colors">
        <div className="grid grid-cols-5 gap-2">
          {swatches.map(([name, cls]) => (
            <div key={name} className="text-[10px] leading-tight">
              <div className={`h-10 rounded-control border border-border ${cls}`} />
              {name}
            </div>
          ))}
        </div>
      </Section>

      <Section title="Type">
        <p className="font-serif text-hero font-bold">A Beautifully Managed Life.</p>
        <p className="font-serif text-h1 font-bold">H1 Book Your Cleaning Service</p>
        <p className="font-serif text-h2 font-bold">H2 Our Services</p>
        <p className="font-serif text-h3 font-bold">H3 Cleaning Service</p>
        <p>Body 16 — Each visit includes regular cleaning of your home.</p>
        <p className="text-help text-muted">Help 14 — Get an instant estimate. Book online anytime.</p>
      </Section>

      <Section title="Buttons">
        <Button block trailing={<ArrowRight aria-hidden className="size-5" />}>
          Continue to Booking
        </Button>
        <Button block loading={loading} onClick={() => setLoading((l) => !l)}>
          {loading ? "Submitting…" : "Confirm Booking (tap to toggle loading)"}
        </Button>
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary">Reschedule</Button>
          <Button disabled>Disabled</Button>
        </div>
      </Section>

      <Section title="Tiles — single">
        <FormCard title="Cleaning Service">
          <TileGroup<CleaningType>
            legend="Cleaning Service"
            value={cleaning}
            onChange={setCleaning}
            options={[
              { value: "standard", label: "Standard Cleaning", icon: House },
              { value: "deep", label: "Deep Cleaning", icon: Sparkle },
              { value: "move", label: "Move-In / Move-Out", icon: Box },
              { value: "construction", label: "Post-Construction Cleaning", icon: Wrench, disabled: true },
            ]}
          />
          <Notice>First appointment? We recommend starting with a Deep Cleaning for a more thorough refresh.</Notice>
        </FormCard>
      </Section>

      <Section title="Pills">
        <FormCard title="How Often Would You Like Service?">
          <ChoicePills<Frequency>
            legend="How often"
            value={frequency}
            onChange={setFrequency}
            options={[
              { value: "one-time", label: "One-Time" },
              { value: "weekly", label: "Weekly" },
              { value: "biweekly", label: "Biweekly" },
              { value: "monthly", label: "Monthly" },
            ]}
          />
          <ChoicePills
            legend="Hours"
            showLegend
            value={hours}
            onChange={setHours}
            options={["3", "4", "5", "6", "7", "8"].map((h) => ({ value: h, label: `${h} hours` }))}
            error="A minimum of 3 hours is required."
          />
        </FormCard>
      </Section>

      <Section title="Tiles — multiple, one column">
        <FormCard title="Optional Add-Ons" description="Personalize your cleaning with additional services.">
          <TileGroup<AddOn>
            multiple
            columns={1}
            legend="Optional add-ons"
            value={addOns}
            onChange={setAddOns}
            options={[
              { value: "oven", label: "Inside Oven", icon: Box },
              { value: "fridge", label: "Inside Refrigerator", icon: Box },
              { value: "windows", label: "Interior Windows", icon: House },
            ]}
          />
        </FormCard>
      </Section>

      <Section title="Fields">
        <FormCard title="Service Address" step={2} description="Enter your service location below.">
          <TextField label="Street address" placeholder="1234 Example Drive" autoComplete="street-address" />
          <TextField label="Apartment / Unit" optional placeholder="Apartment / suite" />
          <div className="grid grid-cols-2 gap-3">
            <TextField label="ZIP Code" inputMode="numeric" defaultValue="9206" error="Enter a 5-digit ZIP code." />
            <SelectField
              label="Home Type"
              placeholder="Select"
              options={[
                { value: "house", label: "House" },
                { value: "condo", label: "Condo" },
              ]}
            />
          </div>
          <TextField label="Disabled" disabled defaultValue="Read only" />
          <TextAreaField label="Additional Notes" optional placeholder="Tell us about any special requests…" />
          <Checkbox
            label="I agree to the Service Terms and Cancellation Policy."
            checked={agree}
            onChange={(e) => setAgree(e.target.checked)}
          />
          <Checkbox label="I authorize Fidura to save my payment method." error="Required to book." />
        </FormCard>
      </Section>

      <Section title="Disclosure">
        <FormCard title="A Deeper Clean, One Area at a Time.">
          <p className="text-help text-muted">
            Each visit includes regular cleaning of your home, plus extra detailed cleaning in a different area.
          </p>
          <Disclosure summary="What's Included? Learn More" expandedSummary="Hide Details">
            <p className="text-help text-muted">Your whole home receives regular Standard Cleaning at every visit.</p>
          </Disclosure>
        </FormCard>
      </Section>

      <Section title="Notices and badges">
        <Notice>This is an estimate. Your exact service price will be confirmed before booking.</Notice>
        <div className="flex gap-2">
          <Badge>After service</Badge>
          <DemoBadge />
        </div>
      </Section>

      <Section title="Estimate card">
        <EstimateCard
          rows={sampleRows}
          price={{ status: "ready", label: "Estimated price range", amount: "$200 – $240", caption: "Transparent pricing · No charge today" }}
          note="This is an estimate. Your exact service price will be confirmed before booking."
        />
        <EstimateCard rows={sampleRows.slice(0, 1)} price={{ status: "loading", label: "Estimated price range" }} />
        <EstimateCard
          rows={sampleRows.slice(0, 1)}
          price={{ status: "incomplete", label: "Estimated price range", message: "Add your home details and ZIP code to see a price." }}
        />
        <EstimateCard
          rows={sampleRows.slice(0, 1)}
          price={{ status: "unavailable", label: "Estimated price range", message: "We don't serve ZIP 90210 yet." }}
        />
        <EstimateCard
          rows={sampleRows.slice(0, 1)}
          price={{ status: "error", label: "Estimated price range", message: "We couldn't load a price.", onRetry: () => {} }}
        />
      </Section>

      <Section title="Checkout price card">
        <PriceCard price={{ status: "ready", label: "Your final price", amount: "$235.00", caption: "Updates automatically if your appointment changes." }} />
        <PriceCard price={{ status: "incomplete", label: "Your final price", message: "Choose a date and arrival window to see your price." }} />
        <PriceCard price={{ status: "loading", label: "Your estimated price" }} />
      </Section>

      <Section title="Status and details">
        <StatusHero title="Your Booking Is Confirmed!" subtitle="Thank you for choosing Fidura. We look forward to serving you." />
        <StatusHero tone="received" title="Your Care Request Has Been Received" subtitle="We'll contact you to arrange an initial care assessment." />
        <FormCard title="Booking Details">
          <DetailList
            rows={[
              { label: "Service", value: "Cleaning" },
              { label: "Service Address", value: "1234 Example Drive, San Diego, CA 92037" },
              { label: "Arrival Window", value: "9:00 AM – 12:00 PM" },
            ]}
          />
        </FormCard>
      </Section>

      <Section title="Service icons">
        <div className="grid grid-cols-3 gap-3">
          {Object.entries(serviceIcons).map(([slug, Icon]) => (
            <div key={slug} className="flex flex-col items-center gap-1 rounded-control border border-border bg-surface p-3 text-center text-[11px]">
              <Icon aria-hidden className="size-9 text-charcoal" />
              {slug}
            </div>
          ))}
          <div className="flex flex-col items-center gap-1 rounded-control border border-border bg-surface p-3 text-center text-[11px]">
            <Sparkles aria-hidden strokeWidth={1.5} className="size-9 text-champagne" />
            accent
          </div>
        </div>
      </Section>
    </PageContainer>
  );
}
