import { type RouteConfig, index, layout, route } from "@react-router/dev/routes";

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
] satisfies RouteConfig;
