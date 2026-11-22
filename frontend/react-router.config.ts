import type { Config } from "@react-router/dev/config";

export default {
  // SPA mode: the build is static files; all data comes from the Go backend.
  ssr: false,
} satisfies Config;
