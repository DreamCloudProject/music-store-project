import type { QueryClient } from "@tanstack/react-query";

import { useAuthStore } from "@/features/auth";
import { favoriteSellerSkuIdsQueryOptions } from "@/features/toggle-track-favorite";
import { fetchPlaylistById } from "@/widgets/playlists";
import {
  fetchTracksByIds,
  fetchTracksPage,
  rememberTrack,
  type CmsSellerSkuItem,
  type TracksUiParams,
} from "@/widgets/tracks-catalog";

import { createProjectionCoordinator } from "../projection/projection-coordinator";

export function createTrackProjectionService(queryClient: QueryClient) {
  const coordinator = createProjectionCoordinator<
    CmsSellerSkuItem,
    CmsSellerSkuItem[]
  >();
  const unsubscribe = useAuthStore.subscribe((state, previous) => {
    if (state.session !== previous.session) coordinator.resetSession();
  });

  const snapshot = () => ({
    bodiesById: Object.fromEntries(
      queryClient
        .getQueriesData<CmsSellerSkuItem>({
          queryKey: ["tracks", "byId"],
        })
        .flatMap(([, item]) => (item ? [[item.id, item]] : [])),
    ),
  });
  const commit = (items: CmsSellerSkuItem[]) => {
    for (const item of items) rememberTrack(queryClient, item);
  };

  function ensureFavorites(source: "prefetch" | "demand" = "demand") {
    const username = useAuthStore.getState().session?.username;
    if (!username) {
      return Promise.reject(new DOMException("Session required", "AbortError"));
    }
    // Один контракт для прогрева и перехода: состав читается тем же RQ-запросом.
    return coordinator.ensureProjection({
      key: `favorites:${username}`,
      source,
      requirement: { kind: "direct-ids", membership: { state: "unknown" } },
      loadMembership: async (signal) => {
        const ids = await queryClient.fetchQuery(
          favoriteSellerSkuIdsQueryOptions(username),
        );
        signal.throwIfAborted();
        return { state: "known", references: ids };
      },
      snapshot,
      hydrate: async (evaluation, signal) => {
        const page = await fetchTracksByIds([...evaluation.missingBodies]);
        signal.throwIfAborted();
        return {
          data: page.items,
          confirmedReferences: page.items.map((item) => item.id),
        };
      },
      commit,
    });
  }

  function ensurePlaylist(playlistId: string, search: string) {
    const session = useAuthStore.getState().session;
    let canonicalIds: string[] = [];
    return coordinator.ensureProjection({
      key: JSON.stringify(["playlist", playlistId, search.trim()]),
      requirement: { kind: "direct-ids", membership: { state: "unknown" } },
      snapshot,
      canonicalReferences: () => canonicalIds,
      loadMembership: async (signal) => {
        const assertCurrent = () => {
          signal.throwIfAborted();
          if (useAuthStore.getState().session !== session) {
            throw new DOMException("Playlist session changed", "AbortError");
          }
        };
        const playlist = await queryClient.fetchQuery({
          queryKey: ["playlists", "byId", playlistId],
          staleTime: 1000 * 60 * 30,
          queryFn: async ({ signal: querySignal }) => {
            const result = await fetchPlaylistById(playlistId);
            querySignal.throwIfAborted();
            assertCurrent();
            return result;
          },
        });
        assertCurrent();
        const params: TracksUiParams = {
          artists: [],
          genres: [],
          search: search.trim(),
          playlistSkuIds: playlist.skuIds,
        };
        const data = await queryClient.fetchInfiniteQuery({
          queryKey: ["tracks", "list", params],
          staleTime: 1000 * 60 * 30,
          gcTime: 1000 * 60 * 30,
          initialPageParam: 0,
          pages: 1,
          queryFn: async ({ pageParam, signal: querySignal }) => {
            const page = await fetchTracksPage({
              ...params,
              offset: pageParam,
              limit: 10,
            });
            querySignal.throwIfAborted();
            assertCurrent();
            return page;
          },
          getNextPageParam: (page) => page.nextOffset ?? undefined,
        });
        assertCurrent();
        const items = data.pages[0]?.items ?? [];
        commit(items);
        canonicalIds = items.map((item) => item.id);
        return { state: "known", references: canonicalIds };
      },
      hydrate: async (evaluation, signal) => {
        const page = await fetchTracksByIds([...evaluation.missingBodies]);
        signal.throwIfAborted();
        return {
          data: page.items,
          confirmedReferences: page.items.map((item) => item.id),
        };
      },
      commit,
    });
  }

  return {
    ensureFavorites,
    ensurePlaylist,
    getTelemetry: coordinator.getTelemetry,
    dispose: () => {
      unsubscribe();
      coordinator.resetSession();
    },
  };
}

const services = new WeakMap<
  QueryClient,
  ReturnType<typeof createTrackProjectionService>
>();

export function trackProjectionService(queryClient: QueryClient) {
  let service = services.get(queryClient);
  if (!service) {
    service = createTrackProjectionService(queryClient);
    services.set(queryClient, service);
  }
  return service;
}
