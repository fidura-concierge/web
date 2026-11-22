import { type RouteConfig, index, layout, route } from "@react-router/dev/routes";

// Developer-only pages are left out of production builds.
const devRoutes = process.env.NODE_ENV === "production" ? [] : [route("dev/ui", "routes/dev-ui.tsx")];

export default [
  // Pages with the site header. Checkout (added later) sits outside this layout:
  // the mockups show no header or logo inside checkout.
  layout("routes/site-layout.tsx", [
    index("routes/home.tsx"),
    route("services/:slug", "routes/questionnaire.tsx"),
    route("*", "routes/not-found.tsx"),
  ]),
  ...devRoutes,
] satisfies RouteConfig;
