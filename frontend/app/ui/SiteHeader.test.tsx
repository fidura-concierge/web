import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterProvider, createMemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SiteHeader } from "./SiteHeader";

function stubCatalog(extra: Record<string, unknown> = {}) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({ demo: true, timezone: "America/Los_Angeles", serviceState: "CA", services: [], ...extra }),
    ),
  );
}

function renderHeader() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([{ path: "*", element: <SiteHeader /> }], { initialEntries: ["/"] });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SiteHeader", () => {
  it("opens a menu listing the six services in homepage order, and Escape closes it", async () => {
    stubCatalog();
    const user = userEvent.setup();
    renderHeader();

    const button = screen.getByRole("button", { name: "Menu" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("navigation", { name: "Main" })).not.toBeInTheDocument();

    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    const nav = screen.getByRole("navigation", { name: "Main" });
    const names = within(nav)
      .getAllByRole("link")
      .map((a) => a.textContent);
    expect(names).toEqual([
      "Home",
      "Cleaning",
      "Home Organization",
      "Home Care / Senior Support",
      "Home Watch",
      "Household Management",
      "Concierge Services",
    ]);
    expect(within(nav).getByRole("link", { name: "Home" })).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveFocus();
  });

  it("shows the demo badge, and a call link only when a phone number is configured", async () => {
    stubCatalog();
    renderHeader();
    expect(await screen.findByText("Demo")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Call Fidura/ })).not.toBeInTheDocument();
  });

  it("links the configured phone number", async () => {
    stubCatalog({ contactPhone: "+18585550100" });
    renderHeader();
    const call = await screen.findByRole("link", { name: "Call Fidura at (858) 555-0100" });
    expect(call).toHaveAttribute("href", "tel:+18585550100");
  });
});
