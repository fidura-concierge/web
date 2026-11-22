import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Links, Meta, Outlet, Scripts, ScrollRestoration, isRouteErrorResponse } from "react-router";

import "@fontsource-variable/inter";
import "./app.css";

import { queryClient } from "~/api/queries";
import { NotFound, SomethingWentWrong } from "~/ui/errors";
import { SiteHeader } from "~/ui/SiteHeader";

import type { Route } from "./+types/root";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#f7f6f1" />
        <Meta />
        <Links />
      </head>
      <body>
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

/** Default title, also baked into the SPA's index.html; pages override it. */
export function meta() {
  return [{ title: "Fidura Concierge & Care Group" }];
}

export default function App() {
  return <Outlet />;
}

/** Shown while the SPA boots. */
export function HydrateFallback() {
  return <div className="min-h-dvh bg-ivory" />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  return (
    <>
      <SiteHeader />
      {notFound ? (
        <NotFound />
      ) : (
        <SomethingWentWrong detail={import.meta.env.DEV && error instanceof Error ? error.message : undefined} />
      )}
    </>
  );
}
