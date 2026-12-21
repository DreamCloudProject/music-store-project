import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { fetchPlaylistById, fetchPlaylistsPage } from "../api/playlists.api";
import type {
  Playlist,
  PlaylistsPageResponse,
  PlaylistsResponse,
} from "../api/playlists.types";

export function usePlaylistsQuery() {
  const queryClient = useQueryClient();
  return useInfiniteQuery<
    PlaylistsPageResponse,
    Error,
    PlaylistsResponse,
    readonly ["playlists", "list"],
    number
  >({
    queryKey: ["playlists", "list"],
    queryFn: async ({ pageParam }) => {
      const page = await fetchPlaylistsPage({
        offset: pageParam,
        limit: 5,
      });
      for (const playlist of page.items) {
        queryClient.setQueryData(["playlists", "byId", playlist.id], playlist);
      }
      return page;
    },
    initialPageParam: 0,
    placeholderData: () => {
      const items = queryClient
        .getQueriesData<Playlist>({ queryKey: ["playlists", "byId"] })
        .flatMap(([, playlist]) => (playlist ? [playlist] : []));
      return items.length
        ? { pages: [{ items, nextOffset: null }], pageParams: [0] }
        : undefined;
    },
    getNextPageParam: (lastPage) => lastPage.nextOffset ?? undefined,
    select: (infinite) => infinite.pages.flatMap((page) => page.items),
    staleTime: 1000 * 60 * 30,
    gcTime: 1000 * 60 * 30,
    refetchOnWindowFocus: false,
  });
}

export function usePlaylistQuery(id: string | undefined) {
  return useQuery<
    Playlist,
    Error,
    Playlist,
    readonly ["playlists", "byId", string]
  >({
    queryKey: ["playlists", "byId", id ?? ""],
    queryFn: () => fetchPlaylistById(id ?? ""),
    enabled: Boolean(id),
    staleTime: 1000 * 60 * 30,
    gcTime: 1000 * 60 * 30,
  });
}
