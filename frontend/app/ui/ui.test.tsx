import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { ChoicePills, TileGroup } from "./choices";
import { Disclosure } from "./Disclosure";
import { Checkbox, TextField } from "./fields";
import { FormCard } from "./FormCard";
import { EstimateCard } from "./pricing";

function SingleTiles() {
  const [v, setV] = useState<"a" | "b" | undefined>(undefined);
  return (
    <TileGroup<"a" | "b">
      legend="Cleaning Service"
      value={v}
      onChange={setV}
      options={[
        { value: "a", label: "Standard Cleaning" },
        { value: "b", label: "Deep Cleaning" },
      ]}
    />
  );
}

function MultiTiles() {
  const [v, setV] = useState<Array<"x" | "y">>([]);
  return (
    <TileGroup<"x" | "y">
      multiple
      legend="Add-ons"
      value={v}
      onChange={setV}
      options={[
        { value: "x", label: "Inside Oven" },
        { value: "y", label: "Interior Windows" },
      ]}
    />
  );
}

describe("TileGroup", () => {
  it("is a named radio group; tapping anywhere on a tile selects it", async () => {
    const user = userEvent.setup();
    render(<SingleTiles />);
    const group = screen.getByRole("group", { name: "Cleaning Service" });
    expect(group).toBeInTheDocument();

    await user.click(screen.getByText("Deep Cleaning"));
    expect(screen.getByRole("radio", { name: "Deep Cleaning" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Standard Cleaning" })).not.toBeChecked();
  });

  it("toggles checkboxes independently in multiple mode", async () => {
    const user = userEvent.setup();
    render(<MultiTiles />);
    const oven = screen.getByRole("checkbox", { name: "Inside Oven" });
    const windows = screen.getByRole("checkbox", { name: "Interior Windows" });

    await user.click(oven);
    await user.click(windows);
    expect(oven).toBeChecked();
    expect(windows).toBeChecked();

    await user.click(oven);
    expect(oven).not.toBeChecked();
    expect(windows).toBeChecked();
  });
});

describe("ChoicePills", () => {
  it("selects with the keyboard (space on focused radio)", async () => {
    const user = userEvent.setup();
    function Pills() {
      const [v, setV] = useState<string | undefined>("weekly");
      return (
        <ChoicePills
          legend="How often"
          value={v}
          onChange={setV}
          options={[
            { value: "weekly", label: "Weekly" },
            { value: "monthly", label: "Monthly" },
          ]}
        />
      );
    }
    render(<Pills />);
    screen.getByRole("radio", { name: "Monthly" }).focus();
    await user.keyboard(" ");
    expect(screen.getByRole("radio", { name: "Monthly" })).toBeChecked();
  });
});

describe("Disclosure", () => {
  it("expands and collapses with aria-expanded, swapping the label", async () => {
    const user = userEvent.setup();
    render(
      <Disclosure summary="What's Included? Learn More" expandedSummary="Hide Details">
        <p>Your whole home receives regular Standard Cleaning.</p>
      </Disclosure>,
    );
    const button = screen.getByRole("button", { name: "What's Included? Learn More" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText(/whole home/)).not.toBeVisible();

    await user.click(button);
    expect(screen.getByRole("button", { name: "Hide Details" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/whole home/)).toBeVisible();
  });
});

describe("fields", () => {
  it("TextField links label, help and error", () => {
    render(<TextField label="ZIP Code" help="Where service is needed" error="Enter a 5-digit ZIP code." />);
    const input = screen.getByLabelText("ZIP Code");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Where service is needed Enter a 5-digit ZIP code.");
  });

  it("Checkbox is labelled by its text", async () => {
    const user = userEvent.setup();
    render(<Checkbox label="I agree to the Service Terms" />);
    const box = screen.getByRole("checkbox", { name: "I agree to the Service Terms" });
    await user.click(screen.getByText("I agree to the Service Terms"));
    expect(box).toBeChecked();
  });
});

describe("FormCard", () => {
  it("announces the step number in the heading", () => {
    render(<FormCard step={2} title="Service Address" />);
    expect(screen.getByRole("heading", { name: "Step 2: Service Address" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Step 2: Service Address" })).toBeInTheDocument();
  });
});

describe("EstimateCard", () => {
  it("puts the price in a polite live region", () => {
    render(
      <EstimateCard
        rows={[{ label: "Service", value: "Standard Cleaning" }]}
        price={{ status: "ready", label: "Estimated price range", amount: "$200 – $240" }}
      />,
    );
    const live = screen.getByText("$200 – $240").closest("[aria-live]");
    expect(live).toHaveAttribute("aria-live", "polite");
  });
});
