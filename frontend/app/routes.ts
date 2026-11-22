import { type RouteConfig, index, route } from "@react-router/dev/routes";

// Developer-only pages are left out of production builds.
const devRoutes = process.env.NODE_ENV === "production" ? [] : [route("dev/ui", "routes/dev-ui.tsx")];

export default [index("routes/home.tsx"), ...devRoutes] satisfies RouteConfig;
