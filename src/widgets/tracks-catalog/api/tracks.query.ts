import {
  queryOptions,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";
import { useEffect } from "react";
import { z } from "zod";

import { mapCmsTracks } from "@/entities/track";

import { filterTracksForUi } from "../lib/filter-tracks-for-ui";
import { fetchTracksByIds, fetchTracksPage } from "../api/tracks.api";
import type {
  CmsSellerSkuItem,
  TracksPageResponse,
  TracksUiParams,
} from "../api/tracks.types";

/** Проекция кеша треков: sku → id, артист → id[], жанр → id[]. */
interface TrackIndexes {
  bySku: Record<string, string>;
  byArtist: Record<string, string[]>;
  byGenre: Record<string, string[]>;
}

export function isCatalogTracksParams(params: unknown) {
  return (
    z
      .strictObject({
        search: z.string(),
        artists: z.array(z.string()),
        genres: z.array(z.string()),
        year: z.string().optional(),
        playlistSkuIds: z.array(z.string()).optional(),
      })
      .transform(
        ({ search, artists, genres, year, playlistSkuIds }) =>
          !search.trim() &&
          artists.length === 0 &&
          genres.length === 0 &&
          !year?.trim() &&
          playlistSkuIds == null,
      )
      .safeParse(params).data === true
  );
}

function catalogPages(queryClient: QueryClient) {
  return queryClient
    .getQueriesData<InfiniteData<TracksPageResponse, number>>({
      queryKey: ["tracks", "list"],
    })
    .flatMap(([key, data]) =>
      isCatalogTracksParams(key[2]) && data != null ? data.pages : [],
    );
}

function parkFilterOptionFromTrack(
  queryClient: QueryClient,
  kind: "artists" | "genres",
  option: { value: string; label: string },
) {
  if (!option.value) return;
  const canonical = new Set(
    (
      queryClient.getQueryData<
        InfiniteData<{ items: { value: string }[] }, number>
      >(["track-filters", kind])?.pages ?? []
    ).flatMap((page) => page.items.map((item) => item.value)),
  );
  queryClient.setQueryData(
    ["track-filters", kind, "potential"],
    (current: { value: string; label: string }[] | undefined) => {
      if (canonical.has(option.value)) {
        return (current ?? []).filter((row) => row.value !== option.value);
      }
      if ((current ?? []).some((row) => row.value === option.value)) {
        return current;
      }
      return [...(current ?? []), option];
    },
  );
}

function parkTrackIdsAsPotential(
  queryClient: QueryClient,
  ids: readonly string[],
) {
  if (!ids.length) return;
  queryClient.setQueryData(
    ["tracks", "potential"],
    (current: string[] | undefined) => {
      const seen = new Set(current ?? []);
      return [
        ...(current ?? []),
        ...ids.filter((id) => {
          if (!id || seen.has(id)) return false;
          seen.add(id);
          return true;
        }),
      ];
    },
  );
}

export function parkSlicedTracksListPages(
  queryClient: QueryClient,
  params: TracksUiParams,
) {
  const current = queryClient.getQueryData<
    InfiniteData<TracksPageResponse, number>
  >(["tracks", "list", params]);
  if (current == null) return [] as string[];
  parkTrackIdsAsPotential(
    queryClient,
    current.pages.slice(1).flatMap((page) => page.items.map((item) => item.id)),
  );
  queryClient.setQueryData(["tracks", "list", params], {
    pages: current.pages.slice(0, 1),
    pageParams: current.pageParams.slice(0, 1),
  });
  return current.pages[0]?.items.map((item) => item.id) ?? [];
}

export function parkTracksListPageOrphans(
  queryClient: QueryClient,
  params: TracksUiParams,
  previousPageIds: readonly string[],
) {
  const current = queryClient.getQueryData<
    InfiniteData<TracksPageResponse, number>
  >(["tracks", "list", params]);
  const kept = new Set(current?.pages[0]?.items.map((item) => item.id) ?? []);
  parkTrackIdsAsPotential(
    queryClient,
    previousPageIds.filter((id) => !kept.has(id)),
  );
}

function parkFilterOptionsFromTrack(
  queryClient: QueryClient,
  item: CmsSellerSkuItem,
) {
  const artistRef = item.productsRef?.find((ref) => ref.id.trim());
  if (artistRef) {
    parkFilterOptionFromTrack(queryClient, "artists", {
      value: artistRef.id.trim(),
      label: artistRef.name?.trim() || artistRef.id.trim(),
    });
  }
  const genreAv = item.attributeValues?.find(
    (av) => av.attributeId === "genre",
  );
  const genreValue = genreAv?.value?.trim();
  if (genreAv && genreValue) {
    const translations = genreAv.mswTranslations ?? [];
    parkFilterOptionFromTrack(queryClient, "genres", {
      value: genreValue,
      label:
        translations.find((row) => row.lang?.isoCode === "ru")?.text?.trim() ||
        translations.find((row) => row.lang?.isoCode === "en")?.text?.trim() ||
        translations[0]?.text?.trim() ||
        genreValue,
    });
  }
}

function scrapeCachedTracksIntoFilterPotential(queryClient: QueryClient) {
  ensureTrackIndexes(queryClient);
  for (const [, item] of queryClient.getQueriesData<CmsSellerSkuItem>({
    queryKey: ["tracks", "byId"],
  })) {
    if (item?.id) parkFilterOptionsFromTrack(queryClient, item);
  }
}

function trackGenreValue(item: CmsSellerSkuItem) {
  return (
    item.attributeValues
      ?.find((av) => av.attributeId === "genre")
      ?.value?.trim() ?? ""
  );
}

function indexTrackInto(indexes: TrackIndexes, item: CmsSellerSkuItem) {
  const skuId = item.embeddedSku?.id?.trim();
  if (skuId) indexes.bySku[skuId] = item.id;
  for (const ref of item.productsRef ?? []) {
    const artistId = ref.id.trim();
    if (!artistId) continue;
    const list = indexes.byArtist[artistId];
    if (list?.includes(item.id)) continue;
    indexes.byArtist[artistId] = [...(list ?? []), item.id];
  }
  const genreValue = trackGenreValue(item);
  if (genreValue) {
    const list = indexes.byGenre[genreValue];
    if (!list?.includes(item.id)) {
      indexes.byGenre[genreValue] = [...(list ?? []), item.id];
    }
  }
}

function collectTrackIndexes(queryClient: QueryClient): TrackIndexes {
  const indexes: TrackIndexes = { bySku: {}, byArtist: {}, byGenre: {} };
  for (const [, item] of queryClient.getQueriesData<CmsSellerSkuItem>({
    queryKey: ["tracks", "byId"],
  })) {
    if (item?.id) indexTrackInto(indexes, item);
  }
  return indexes;
}

function collectByIdTracks(queryClient: QueryClient): CmsSellerSkuItem[] {
  const tracks: CmsSellerSkuItem[] = [];
  for (const [, item] of queryClient.getQueriesData<CmsSellerSkuItem>({
    queryKey: ["tracks", "byId"],
  })) {
    if (item?.id) tracks.push(item);
  }
  return tracks;
}

/**
 * Индекс полон, если в нём есть каждый индексируемый трек из `byId`
 * и нет id, потерявших источник (сборщик мусора удалил `byId`).
 * Сравнение по count не годится: устаревшие id после GC маскируют пропуски.
 */
function indexesCoverById(
  indexes: TrackIndexes,
  byIdTracks: readonly CmsSellerSkuItem[],
) {
  const expected: TrackIndexes = { bySku: {}, byArtist: {}, byGenre: {} };
  for (const track of byIdTracks) indexTrackInto(expected, track);
  if (Object.keys(indexes.bySku).length !== Object.keys(expected.bySku).length)
    return false;
  for (const [sku, id] of Object.entries(expected.bySku)) {
    if (indexes.bySku[sku] !== id) return false;
  }
  for (const kind of ["byArtist", "byGenre"] as const) {
    if (
      Object.keys(indexes[kind]).length !== Object.keys(expected[kind]).length
    )
      return false;
    for (const [key, ids] of Object.entries(expected[kind])) {
      const actual = new Set(indexes[kind][key] ?? []);
      if (actual.size !== ids.length || ids.some((id) => !actual.has(id)))
        return false;
    }
  }
  return true;
}

function rebuildTrackIndexes(queryClient: QueryClient) {
  queryClient.setQueryData(
    ["tracks", "indexes"],
    collectTrackIndexes(queryClient),
  );
}

function ensureTrackIndexes(queryClient: QueryClient) {
  const current = queryClient.getQueryData<TrackIndexes>(["tracks", "indexes"]);
  const byIdTracks = collectByIdTracks(queryClient);
  if (current != null && indexesCoverById(current, byIdTracks)) return;
  rebuildTrackIndexes(queryClient);
}

export function rememberTrack(
  queryClient: QueryClient,
  item: CmsSellerSkuItem,
  fromCatalog = false,
) {
  queryClient.setQueryData(["tracks", "byId", item.id], item);
  queryClient.setQueryData(
    ["tracks", "indexes"],
    (current: TrackIndexes | undefined) => {
      const indexes: TrackIndexes = {
        bySku: { ...(current?.bySku ?? {}) },
        byArtist: { ...(current?.byArtist ?? {}) },
        byGenre: { ...(current?.byGenre ?? {}) },
      };
      indexTrackInto(indexes, item);
      return indexes;
    },
  );
  parkFilterOptionsFromTrack(queryClient, item);
  if (fromCatalog) {
    queryClient.setQueryData(
      ["tracks", "potential"],
      (ids: string[] | undefined) => (ids ?? []).filter((id) => id !== item.id),
    );
    return;
  }
  const inCatalog = catalogPages(queryClient).some((page) =>
    page.items.some((row) => row.id === item.id),
  );
  if (inCatalog) return;
  queryClient.setQueryData(
    ["tracks", "potential"],
    (ids: string[] | undefined) =>
      (ids ?? []).includes(item.id) ? ids : [...(ids ?? []), item.id],
  );
}

function indexesSnapshot(queryClient: QueryClient) {
  const current = queryClient.getQueryData<TrackIndexes>(["tracks", "indexes"]);
  const byIdTracks = collectByIdTracks(queryClient);
  if (current != null && indexesCoverById(current, byIdTracks)) return current;
  return collectTrackIndexes(queryClient);
}

function trackIndexes(queryClient: QueryClient) {
  return (
    queryClient.getQueryData<TrackIndexes>(["tracks", "indexes"]) ?? {
      bySku: {},
      byArtist: {},
      byGenre: {},
    }
  );
}

function sellerIdsForParams(params: TracksUiParams, indexes: TrackIndexes) {
  const { bySku, byArtist, byGenre } = indexes;
  let ids: string[] | undefined;
  if (params.playlistSkuIds != null) {
    ids = params.playlistSkuIds.flatMap((sku) => {
      const id = bySku[sku];
      return id ? [id] : [];
    });
  }
  if (params.artists.length) {
    const allow = new Set(params.artists.flatMap((id) => byArtist[id] ?? []));
    ids = ids ? ids.filter((id) => allow.has(id)) : [...allow];
  }
  if (params.genres.length) {
    const allow = new Set(params.genres.flatMap((id) => byGenre[id] ?? []));
    ids = ids ? ids.filter((id) => allow.has(id)) : [...allow];
  }
  if (ids) return ids;
  return [
    ...new Set([
      ...Object.values(bySku),
      ...Object.values(byArtist).flat(),
      ...Object.values(byGenre).flat(),
    ]),
  ];
}

function scrapePlaceholderItems(
  queryClient: QueryClient,
  params: TracksUiParams,
) {
  return filterTracksForUi(
    sellerIdsForParams(params, indexesSnapshot(queryClient)).flatMap((id) => {
      const item = queryClient.getQueryData<CmsSellerSkuItem>([
        "tracks",
        "byId",
        id,
      ]);
      return item ? [item] : [];
    }),
    params,
  );
}

export function usePotentialTracksQuery(params: TracksUiParams) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ["tracks", "potential"],
    queryFn: async () =>
      queryClient.getQueryData<string[]>(["tracks", "potential"]) ?? [],
    staleTime: Infinity,
    gcTime: 1000 * 60 * 30,
    initialData: [] as string[],
    select: (ids) =>
      mapCmsTracks(
        filterTracksForUi(
          ids.flatMap((id) => {
            const item = queryClient.getQueryData<CmsSellerSkuItem>([
              "tracks",
              "byId",
              id,
            ]);
            return item ? [item] : [];
          }),
          params,
        ),
      ),
  });
}

export function useTracksListQuery(params: TracksUiParams, enabled = true) {
  const queryClient = useQueryClient();
  useQuery({
    queryKey: ["tracks", "indexes"],
    queryFn: async () => {
      ensureTrackIndexes(queryClient);
      return trackIndexes(queryClient);
    },
    staleTime: Infinity,
    gcTime: 1000 * 60 * 30,
  });
  const catalog = isCatalogTracksParams(params);
  const query = useInfiniteQuery<
    TracksPageResponse,
    Error,
    ReturnType<typeof mapCmsTracks>,
    (string | TracksUiParams)[],
    number
  >({
    queryKey: ["tracks", "list", params],
    enabled,
    staleTime: 1000 * 60 * 30,
    gcTime: 1000 * 60 * 30,
    refetchOnWindowFocus: false,
    initialPageParam: 0,
    queryFn: async ({ pageParam, signal }) => {
      const page = await fetchTracksPage({
        offset: pageParam,
        limit: 10,
        search: params.search,
        artists: params.artists,
        genres: params.genres,
        year: params.year,
        playlistSkuIds: params.playlistSkuIds,
      });
      signal.throwIfAborted();
      for (const item of page.items) {
        rememberTrack(queryClient, item, catalog);
      }
      return page;
    },
    ...(catalog
      ? {}
      : {
          placeholderData: ():
            | InfiniteData<TracksPageResponse, number>
            | undefined => {
            const items = scrapePlaceholderItems(queryClient, params);
            if (!items.length) return undefined;
            return {
              pages: [{ items, nextOffset: null }],
              pageParams: [0],
            };
          },
        }),
    select: (infinite) => mapCmsTracks(infinite.pages.flatMap((p) => p.items)),
    getNextPageParam: (lastPage) => lastPage.nextOffset ?? undefined,
  });
  useEffect(() => {
    scrapeCachedTracksIntoFilterPotential(queryClient);
  }, [queryClient, query.dataUpdatedAt]);
  return query;
}

/**
 * Догрузка избранного: ключ держит все id избранного (не только missing),
 * поэтому не меняется между прогонами и остаётся стабильным после GC byId.
 * `staleTime: 0` заставляет пересчитать missing на каждом запуске.
 */
export function missingTracksQueryOptions(
  queryClient: QueryClient,
  ids: readonly string[],
  username: string,
) {
  const allIds = [...new Set(ids)];
  return queryOptions({
    queryKey: ["tracks", "my", username, allIds],
    staleTime: 0,
    gcTime: 1000 * 60 * 30,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      const missing = allIds.filter(
        (id) => queryClient.getQueryData(["tracks", "byId", id]) == null,
      );
      if (!missing.length) return [] as CmsSellerSkuItem[];
      const page = await fetchTracksByIds(missing);
      const requested = new Set(missing);
      const items = page.items.filter((item) => requested.has(item.id));
      // После logout кеш очищается: прерванный запрос не должен писать в него.
      if (!signal.aborted) {
        for (const item of items) rememberTrack(queryClient, item);
      }
      return items;
    },
  });
}

/**
 * Префетч первой страницы списка с тем же ключом и параметрами,
 * что у `useTracksListQuery`, чтобы открытие страницы не ждало сеть.
 */
export function prefetchTracksList(
  queryClient: QueryClient,
  params: TracksUiParams,
) {
  if (queryClient.getQueryData(["tracks", "list", params]) != null) return;
  if (
    queryClient.isFetching({
      queryKey: ["tracks", "list", params],
      exact: true,
    }) > 0
  )
    return;
  const catalog = isCatalogTracksParams(params);
  return queryClient.prefetchInfiniteQuery({
    queryKey: ["tracks", "list", params],
    staleTime: 1000 * 60 * 30,
    gcTime: 1000 * 60 * 30,
    initialPageParam: 0,
    queryFn: async ({ pageParam, signal }) => {
      const page = await fetchTracksPage({
        offset: pageParam,
        limit: 10,
        search: params.search,
        artists: params.artists,
        genres: params.genres,
        year: params.year,
        playlistSkuIds: params.playlistSkuIds,
      });
      signal.throwIfAborted();
      for (const item of page.items) {
        rememberTrack(queryClient, item, catalog);
      }
      return page as TracksPageResponse;
    },
    getNextPageParam: (lastPage: TracksPageResponse) =>
      lastPage.nextOffset ?? undefined,
  });
}
