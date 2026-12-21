import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { fetchTrackFilterPage } from "../api/track-filters.api";
import type {
  FilterOption,
  FilterOptionsPageResponse,
  TrackFilterKind,
} from "../api/track-filters.types";

export function usePotentialFilterOptionsQuery(kind: TrackFilterKind) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ["track-filters", kind, "potential"],
    queryFn: async () =>
      queryClient.getQueryData<FilterOption[]>([
        "track-filters",
        kind,
        "potential",
      ]) ?? [],
    staleTime: Infinity,
    gcTime: 1000 * 60 * 30,
    initialData: [] as FilterOption[],
  });
}

export function useTrackFilterOptionsQuery(kind: TrackFilterKind) {
  const queryClient = useQueryClient();
  return useInfiniteQuery<
    FilterOptionsPageResponse,
    Error,
    FilterOption[],
    readonly ["track-filters", TrackFilterKind],
    number
  >({
    queryKey: ["track-filters", kind],
    queryFn: async ({ pageParam }) => {
      const page = await fetchTrackFilterPage({
        kind,
        offset: pageParam,
        limit: 5,
      });
      queryClient.setQueryData(
        ["track-filters", kind, "potential"],
        (current: FilterOption[] | undefined) => {
          const seen = new Set(page.items.map((item) => item.value));
          return (current ?? []).filter((option) => !seen.has(option.value));
        },
      );
      return page;
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextOffset ?? undefined,
    select: (infinite) => infinite.pages.flatMap((page) => page.items),
    staleTime: 1000 * 60 * 30,
    gcTime: 1000 * 60 * 30,
    refetchOnWindowFocus: false,
  });
}
