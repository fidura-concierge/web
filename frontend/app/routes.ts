import { type RouteConfig, index, layout, route } from "@react-router/dev/routes";

// Developer-only pages are left out of production builds.
const devRoutes = process.env.NODE_ENV === "production" ? [] : [route("dev/ui", "routes/dev-ui.tsx")];

export default [
  // Pages with the site header.
  layout("routes/site-layout.tsx", [
    index("routes/home.tsx"),
    route("services/:slug", "routes/questionnaire.tsx"),
    route("services/:slug/confirmation/:bookingId", "routes/confirmation.tsx"),
    route("*", "routes/not-found.tsx"),
  ]),
  // Checkout has no site header or logo (mobile mockups pp. 7–8).
  route("services/:slug/checkout", "routes/checkout.tsx"),
  ...devRoutes,
] satisfies RouteConfig;
