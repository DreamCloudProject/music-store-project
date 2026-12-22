import { QueryClient } from "@tanstack/react-query";
import type { InfiniteData } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  CmsSellerSkuItem,
  TracksPageResponse,
  TracksUiParams,
} from "../../api/tracks.types";

// Сбрасываем кеш модулей до регистрации моков: без этого слайсовый модуль
// остаётся закешированным с настоящим сетевым слоем (Vitest 4 + threads).
vi.hoisted(() => vi.resetModules());

const apiMocks = vi.hoisted(() => ({
  fetchTracksPage: vi.fn(),
  fetchTracksByIds: vi.fn(),
}));

let queryClient: QueryClient;

const catalogParams: TracksUiParams = {
  search: "",
  artists: [],
  genres: [],
};

function makeTrack(
  overrides: Partial<CmsSellerSkuItem> = {},
): CmsSellerSkuItem {
  return {
    id: "seller-1",
    name: "Ночной джаз",
    embeddedSku: { id: "sku-1" },
    productsRef: [{ id: "artist-1", name: "Кино" }],
    attributeValues: [
      {
        attributeId: "genre",
        value: " rock ",
        mswTranslations: [{ text: "Рок", lang: { isoCode: "ru" } }],
      },
    ],
    ...overrides,
  };
}

function pageOf(
  items: CmsSellerSkuItem[],
  nextOffset: number | null = null,
): TracksPageResponse {
  return { items, nextOffset };
}

async function loadQuery() {
  return import("../../api/tracks.query");
}

beforeEach(() => {
  vi.resetModules();
  apiMocks.fetchTracksPage.mockReset();
  apiMocks.fetchTracksByIds.mockReset();
  vi.doMock("../../api/tracks.api", () => ({
    fetchTracksPage: apiMocks.fetchTracksPage,
    fetchTracksByIds: apiMocks.fetchTracksByIds,
  }));
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
});

afterEach(() => {
  queryClient.clear();
  vi.doUnmock("../../api/tracks.api");
});

describe("isCatalogTracksParams", () => {
  it("возвращает true для пустых параметров каталога, включая undefined-опции", async () => {
    const { isCatalogTracksParams } = await loadQuery();

    expect(isCatalogTracksParams({ search: "", artists: [], genres: [] })).toBe(
      true,
    );
    expect(
      isCatalogTracksParams({
        search: "",
        artists: [],
        genres: [],
        year: undefined,
        playlistSkuIds: undefined,
      }),
    ).toBe(true);
    expect(
      isCatalogTracksParams({ search: "", artists: [], genres: [], year: "" }),
    ).toBe(true);
    expect(
      isCatalogTracksParams({
        search: "",
        artists: [],
        genres: [],
        year: "   ",
      }),
    ).toBe(true);
  });

  it("возвращает false, когда задан любой фильтр каталога", async () => {
    const { isCatalogTracksParams } = await loadQuery();
    const base = {
      search: "",
      artists: [] as string[],
      genres: [] as string[],
    };

    expect(isCatalogTracksParams({ ...base, search: "rock" })).toBe(false);
    expect(isCatalogTracksParams({ ...base, search: "  rock  " })).toBe(false);
    expect(isCatalogTracksParams({ ...base, artists: ["artist-1"] })).toBe(
      false,
    );
    expect(isCatalogTracksParams({ ...base, genres: ["rock"] })).toBe(false);
    expect(isCatalogTracksParams({ ...base, year: "newer" })).toBe(false);
    expect(isCatalogTracksParams({ ...base, playlistSkuIds: ["sku-1"] })).toBe(
      false,
    );
    // Пустой массив — это тоже «заданный» плейлист (без треков), а не каталог.
    expect(isCatalogTracksParams({ ...base, playlistSkuIds: [] })).toBe(false);
  });

  it("возвращает false при лишних ключах параметров", async () => {
    const { isCatalogTracksParams } = await loadQuery();

    expect(
      isCatalogTracksParams({
        search: "",
        artists: [],
        genres: [],
        extra: true,
      }),
    ).toBe(false);
  });

  it("считает search только из пробелов пустым (текущее поведение)", async () => {
    const { isCatalogTracksParams } = await loadQuery();

    expect(
      isCatalogTracksParams({ search: "   ", artists: [], genres: [] }),
    ).toBe(true);
  });

  it("возвращает false для мусора и неполных параметров", async () => {
    const { isCatalogTracksParams } = await loadQuery();

    expect(isCatalogTracksParams(null)).toBe(false);
    expect(isCatalogTracksParams(undefined)).toBe(false);
    expect(isCatalogTracksParams(42)).toBe(false);
    expect(isCatalogTracksParams("catalog")).toBe(false);
    expect(isCatalogTracksParams([])).toBe(false);
    expect(isCatalogTracksParams({})).toBe(false);
    expect(isCatalogTracksParams({ artists: [], genres: [] })).toBe(false);
    expect(isCatalogTracksParams({ search: "", artists: [] })).toBe(false);
    expect(isCatalogTracksParams({ search: 42, artists: [], genres: [] })).toBe(
      false,
    );
    expect(
      isCatalogTracksParams({ search: "", artists: "artist-1", genres: [] }),
    ).toBe(false);
    expect(
      isCatalogTracksParams({ search: "", artists: [1], genres: [] }),
    ).toBe(false);
    expect(
      isCatalogTracksParams({
        search: "",
        artists: [],
        genres: [],
        year: 2024,
      }),
    ).toBe(false);
    expect(
      isCatalogTracksParams({
        search: "",
        artists: [],
        genres: [],
        playlistSkuIds: "sku-1",
      }),
    ).toBe(false);
  });
});

describe("rememberTrack", () => {
  it("пишет byId, индексы и убирает id из potential для трека из каталога", async () => {
    const { rememberTrack } = await loadQuery();
    const item = makeTrack({
      // Дублирующийся ref не должен продублировать id в byArtist.
      productsRef: [{ id: "artist-1", name: "Кино" }, { id: "artist-1" }],
    });
    queryClient.setQueryData<string[]>(
      ["tracks", "potential"],
      ["seller-1", "other-1"],
    );

    rememberTrack(queryClient, item, true);

    expect(queryClient.getQueryData(["tracks", "byId", "seller-1"])).toBe(item);
    expect(queryClient.getQueryData(["tracks", "indexes"])).toEqual({
      bySku: { "sku-1": "seller-1" },
      byArtist: { "artist-1": ["seller-1"] },
      byGenre: { rock: ["seller-1"] },
    });
    expect(queryClient.getQueryData(["tracks", "potential"])).toEqual([
      "other-1",
    ]);
  });

  it("не дублирует id в индексах и potential при повторном вызове вне каталога", async () => {
    const { rememberTrack } = await loadQuery();
    const item = makeTrack();

    rememberTrack(queryClient, item);
    rememberTrack(queryClient, item);

    expect(queryClient.getQueryData(["tracks", "indexes"])).toEqual({
      bySku: { "sku-1": "seller-1" },
      byArtist: { "artist-1": ["seller-1"] },
      byGenre: { rock: ["seller-1"] },
    });
    expect(queryClient.getQueryData(["tracks", "potential"])).toEqual([
      "seller-1",
    ]);
  });

  it("не добавляет id в potential, если трек уже есть на каталожной странице", async () => {
    const { rememberTrack } = await loadQuery();
    const item = makeTrack();
    queryClient.setQueryData<InfiniteData<TracksPageResponse, number>>(
      ["tracks", "list", catalogParams],
      {
        pages: [pageOf([item])],
        pageParams: [0],
      },
    );

    rememberTrack(queryClient, item);

    expect(queryClient.getQueryData(["tracks", "potential"])).toBeUndefined();
    expect(queryClient.getQueryData(["tracks", "indexes"])).toEqual({
      bySku: { "sku-1": "seller-1" },
      byArtist: { "artist-1": ["seller-1"] },
      byGenre: { rock: ["seller-1"] },
    });
  });

  it("не добавляет id в potential, если трек есть в другом каталожном кеше", async () => {
    const { rememberTrack } = await loadQuery();
    const item = makeTrack();
    const spacedCatalogParams: TracksUiParams = {
      ...catalogParams,
      search: "   ",
    };
    queryClient.setQueryData<InfiniteData<TracksPageResponse, number>>(
      ["tracks", "list", catalogParams],
      { pages: [pageOf([])], pageParams: [0] },
    );
    queryClient.setQueryData<InfiniteData<TracksPageResponse, number>>(
      ["tracks", "list", spacedCatalogParams],
      { pages: [pageOf([item])], pageParams: [0] },
    );

    rememberTrack(queryClient, item);

    expect(queryClient.getQueryData(["tracks", "potential"])).toBeUndefined();
  });

  it("не индексирует пустые sku, artist и genre", async () => {
    const { rememberTrack } = await loadQuery();
    const item = makeTrack({
      id: "seller-empty",
      embeddedSku: { id: "   " },
      productsRef: [{ id: "  " }],
      attributeValues: [{ attributeId: "genre", value: "   " }],
    });

    rememberTrack(queryClient, item, true);

    expect(queryClient.getQueryData(["tracks", "indexes"])).toEqual({
      bySku: {},
      byArtist: {},
      byGenre: {},
    });
  });
});

describe("parkSlicedTracksListPages", () => {
  it("без кеша возвращает [] и ничего не пишет в potential", async () => {
    const { parkSlicedTracksListPages } = await loadQuery();

    const ids = parkSlicedTracksListPages(queryClient, catalogParams);

    expect(ids).toEqual([]);
    expect(queryClient.getQueryData(["tracks", "potential"])).toBeUndefined();
    expect(
      queryClient.getQueryData(["tracks", "list", catalogParams]),
    ).toBeUndefined();
  });

  it("оставляет первую страницу, а id остальных переносит в potential без дублей", async () => {
    const { parkSlicedTracksListPages } = await loadQuery();
    const params: TracksUiParams = {
      ...catalogParams,
      playlistSkuIds: ["sku-1"],
    };
    queryClient.setQueryData<string[]>(["tracks", "potential"], ["t-2"]);
    queryClient.setQueryData<InfiniteData<TracksPageResponse, number>>(
      ["tracks", "list", params],
      {
        pages: [
          pageOf([makeTrack({ id: "t-1" })]),
          pageOf([makeTrack({ id: "t-2" }), makeTrack({ id: "t-3" })]),
          pageOf([makeTrack({ id: "t-4" })]),
        ],
        pageParams: [0, 10, 20],
      },
    );

    const ids = parkSlicedTracksListPages(queryClient, params);

    expect(ids).toEqual(["t-1"]);
    expect(queryClient.getQueryData(["tracks", "potential"])).toEqual([
      "t-2",
      "t-3",
      "t-4",
    ]);
    const cached = queryClient.getQueryData<
      InfiniteData<TracksPageResponse, number>
    >(["tracks", "list", params]);
    expect(
      cached?.pages.map((page) => page.items.map((row) => row.id)),
    ).toEqual([["t-1"]]);
    expect(cached?.pageParams).toEqual([0]);
  });
});

describe("parkTracksListPageOrphans", () => {
  it("переносит в potential только id, отсутствующие на текущей первой странице", async () => {
    const { parkTracksListPageOrphans } = await loadQuery();
    const params: TracksUiParams = { ...catalogParams, search: "jazz" };
    queryClient.setQueryData<InfiniteData<TracksPageResponse, number>>(
      ["tracks", "list", params],
      {
        pages: [
          pageOf([makeTrack({ id: "t-1" }), makeTrack({ id: "t-2" })]),
          pageOf([makeTrack({ id: "t-3" })]),
        ],
        pageParams: [0, 10],
      },
    );

    parkTracksListPageOrphans(queryClient, params, [
      "t-1",
      "t-3",
      "t-2",
      "t-4",
    ]);

    // t-3 лежит на второй странице, но не на первой — это «сирота».
    expect(queryClient.getQueryData(["tracks", "potential"])).toEqual([
      "t-3",
      "t-4",
    ]);
  });

  it("переносит все previousPageIds в potential, если текущей страницы нет", async () => {
    const { parkTracksListPageOrphans } = await loadQuery();

    parkTracksListPageOrphans(queryClient, catalogParams, ["t-5", "t-6"]);

    expect(queryClient.getQueryData(["tracks", "potential"])).toEqual([
      "t-5",
      "t-6",
    ]);
  });
});

describe("missingTracksQueryOptions", () => {
  it("возвращает [] и не ходит в сеть, когда все id уже в byId", async () => {
    const { missingTracksQueryOptions } = await loadQuery();
    queryClient.setQueryData(
      ["tracks", "byId", "t-1"],
      makeTrack({ id: "t-1" }),
    );
    queryClient.setQueryData(
      ["tracks", "byId", "t-2"],
      makeTrack({ id: "t-2" }),
    );
    const options = missingTracksQueryOptions(
      queryClient,
      ["t-1", "t-2", "t-1"],
      "user",
    );

    const result = await options.queryFn!({
      signal: new AbortController().signal,
    } as never);

    expect(result).toEqual([]);
    expect(apiMocks.fetchTracksByIds).not.toHaveBeenCalled();
    expect(options.queryKey).toEqual(["tracks", "my", "user", ["t-1", "t-2"]]);
  });

  it("запрашивает только missing id и пополняет byId через rememberTrack", async () => {
    const { missingTracksQueryOptions } = await loadQuery();
    queryClient.setQueryData(
      ["tracks", "byId", "t-1"],
      makeTrack({ id: "t-1" }),
    );
    const fetched = makeTrack({ id: "t-2", embeddedSku: { id: "sku-2" } });
    const extra = makeTrack({
      id: "t-extra",
      embeddedSku: { id: "sku-extra" },
    });
    apiMocks.fetchTracksByIds.mockResolvedValue(pageOf([fetched, extra]));
    const options = missingTracksQueryOptions(
      queryClient,
      ["t-1", "t-2", "t-2"],
      "user",
    );

    const result = await options.queryFn!({
      signal: new AbortController().signal,
    } as never);

    expect(result).toEqual([fetched]);
    expect(apiMocks.fetchTracksByIds).toHaveBeenCalledExactlyOnceWith(["t-2"]);
    expect(queryClient.getQueryData(["tracks", "byId", "t-2"])).toBe(fetched);
    expect(
      queryClient.getQueryData(["tracks", "byId", "t-extra"]),
    ).toBeUndefined();
    expect(queryClient.getQueryData(["tracks", "indexes"])).toMatchObject({
      bySku: { "sku-2": "t-2" },
    });
  });

  it("не пишет в byId, если сигнал уже прерван (logout)", async () => {
    const { missingTracksQueryOptions } = await loadQuery();
    const fetched = makeTrack({ id: "t-9", embeddedSku: { id: "sku-9" } });
    apiMocks.fetchTracksByIds.mockResolvedValue(pageOf([fetched]));
    const controller = new AbortController();
    controller.abort();
    const options = missingTracksQueryOptions(queryClient, ["t-9"], "user");

    const result = await options.queryFn!({
      signal: controller.signal,
    } as never);

    expect(result).toEqual([fetched]);
    expect(queryClient.getQueryData(["tracks", "byId", "t-9"])).toBeUndefined();
  });
});

describe("prefetchTracksList", () => {
  it("не делает запрос, если данные уже в кеше", async () => {
    const { prefetchTracksList } = await loadQuery();
    queryClient.setQueryData<InfiniteData<TracksPageResponse, number>>(
      ["tracks", "list", catalogParams],
      { pages: [pageOf([])], pageParams: [0] },
    );

    const result = await prefetchTracksList(queryClient, catalogParams);

    expect(result).toBeUndefined();
    expect(apiMocks.fetchTracksPage).not.toHaveBeenCalled();
  });

  it("не блокирует prefetch каталога загрузкой другого списка", async () => {
    const { prefetchTracksList } = await loadQuery();
    const pendingParams: TracksUiParams = { ...catalogParams, search: "one" };
    // Висящий запрос другого ключа по тому же префиксу ["tracks", "list"].
    void queryClient.prefetchInfiniteQuery({
      queryKey: ["tracks", "list", pendingParams],
      initialPageParam: 0,
      queryFn: () => new Promise<TracksPageResponse>(() => {}),
    });
    await Promise.resolve();
    expect(
      queryClient.isFetching({ queryKey: ["tracks", "list"] }),
    ).toBeGreaterThan(0);
    const item = makeTrack();
    apiMocks.fetchTracksPage.mockResolvedValue(pageOf([item]));

    await prefetchTracksList(queryClient, catalogParams);

    expect(apiMocks.fetchTracksPage).toHaveBeenCalledTimes(1);
    expect(queryClient.getQueryData(["tracks", "list", catalogParams])).toEqual(
      { pages: [pageOf([item])], pageParams: [0] },
    );
  });

  it("не запускает второй prefetch того же ключа, пока он загружается", async () => {
    const { prefetchTracksList } = await loadQuery();
    let resolve!: (page: TracksPageResponse) => void;
    apiMocks.fetchTracksPage.mockReturnValue(
      new Promise((done) => {
        resolve = done;
      }),
    );
    const pending = prefetchTracksList(queryClient, catalogParams);
    await Promise.resolve();

    const result = await prefetchTracksList(queryClient, catalogParams);

    expect(result).toBeUndefined();
    expect(apiMocks.fetchTracksPage).toHaveBeenCalledTimes(1);
    resolve(pageOf([]));
    await pending;
  });

  it("загружает первую страницу и кладёт её в кеш списка", async () => {
    const { prefetchTracksList } = await loadQuery();
    const item = makeTrack();
    apiMocks.fetchTracksPage.mockResolvedValue(pageOf([item]));

    await prefetchTracksList(queryClient, catalogParams);

    expect(apiMocks.fetchTracksPage).toHaveBeenCalledExactlyOnceWith({
      offset: 0,
      limit: 10,
      search: "",
      artists: [],
      genres: [],
      year: undefined,
      playlistSkuIds: undefined,
    });
    expect(queryClient.getQueryData(["tracks", "list", catalogParams])).toEqual(
      {
        pages: [pageOf([item])],
        pageParams: [0],
      },
    );
    expect(queryClient.getQueryData(["tracks", "byId", "seller-1"])).toBe(item);
  });
});
