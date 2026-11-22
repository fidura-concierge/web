import { QueryClient, useQuery } from "@tanstack/react-query";

import { ApiError, api, unwrap } from "./client";

/** One client for the SPA. Client errors (4xx) aren't retried. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failures, error) => !(error instanceof ApiError && error.status < 500) && failures < 2,
      refetchOnWindowFocus: false,
    },
  },
});

export const queryKeys = {
  catalog: ["catalog"] as const,
};

/** Services and public configuration. Rarely changes, so it's cached for a while. */
export function useCatalog() {
  return useQuery({
    queryKey: queryKeys.catalog,
    queryFn: async ({ signal }) => unwrap(await api.GET("/catalog", { signal })),
    staleTime: 5 * 60_000,
  });
}
