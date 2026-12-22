import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { fetchTracksByIds, fetchTracksPage } from "../../api/tracks.api";
import {
  missingTracksQueryOptions,
  prefetchTracksList,
  useTracksListQuery,
} from "../../api/tracks.query";
import type {
  CmsSellerSkuItem,
  TracksPageResponse,
} from "../../api/tracks.types";

vi.hoisted(() => vi.resetModules());
vi.mock("../../api/tracks.api", () => ({
  fetchTracksByIds: vi.fn(),
  fetchTracksPage: vi.fn(),
}));

let client: QueryClient;
beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.clearAllMocks();
});
afterEach(() => client.clear());

const track: CmsSellerSkuItem = {
  id: "seller",
  name: "Track",
  embeddedSku: { id: "sku" },
  productsRef: [{ id: "artist", name: "Artist" }],
  attributeValues: [{ attributeId: "genre", value: "rock" }],
};
const home = { search: "", artists: [], genres: [] };

it("догружает только missing и наполняет индексы и потенциал фасетов", async () => {
  client.setQueryData(["tracks", "byId", "known"], { id: "known" });
  vi.mocked(fetchTracksByIds).mockResolvedValue({
    items: [track],
    nextOffset: null,
  });
  const options = missingTracksQueryOptions(
    client,
    ["known", "seller", "seller"],
    "user",
  );
  expect(options.queryKey).toEqual([
    "tracks",
    "my",
    "user",
    ["known", "seller"],
  ]);
  await client.fetchQuery(options);
  expect(fetchTracksByIds).toHaveBeenCalledExactlyOnceWith(["seller"]);
  expect(client.getQueryData(["tracks", "indexes"])).toEqual({
    bySku: { sku: "seller" },
    byArtist: { artist: ["seller"] },
    byGenre: { rock: ["seller"] },
  });
  expect(
    client.getQueryData(["track-filters", "artists", "potential"]),
  ).toEqual([{ value: "artist", label: "Artist" }]);
  await client.fetchQuery(options);
  expect(fetchTracksByIds).toHaveBeenCalledTimes(1);
});

it("отмена при очистке кеша не дописывает byId после завершения сети", async () => {
  let resolve!: (page: TracksPageResponse) => void;
  vi.mocked(fetchTracksByIds).mockReturnValue(
    new Promise((done) => {
      resolve = done;
    }),
  );
  const pending = client
    .fetchQuery(missingTracksQueryOptions(client, ["seller"], "user"))
    .catch(() => undefined);
  client.clear();
  resolve({ items: [track], nextOffset: null });
  await pending;
  await Promise.resolve();
  expect(client.getQueryData(["tracks", "byId", "seller"])).toBeUndefined();
});

it("prefetch использует ключ списка, не повторяется при попадании и не блокирует другие list", async () => {
  vi.mocked(fetchTracksPage).mockResolvedValue({
    items: [track],
    nextOffset: null,
  });
  await prefetchTracksList(client, home);
  expect(client.getQueryData(["tracks", "list", home])).toEqual({
    pages: [{ items: [track], nextOffset: null }],
    pageParams: [0],
  });
  await prefetchTracksList(client, home);
  expect(fetchTracksPage).toHaveBeenCalledTimes(1);

  let resolveOne!: (page: TracksPageResponse) => void;
  vi.mocked(fetchTracksPage).mockImplementation((input) => {
    if (input.search === "one") {
      return new Promise((done) => {
        resolveOne = done;
      });
    }
    return Promise.resolve({ items: [], nextOffset: null });
  });
  const pendingOne = prefetchTracksList(client, { ...home, search: "one" });
  await Promise.resolve();
  await prefetchTracksList(client, { ...home, search: "one" });
  expect(fetchTracksPage).toHaveBeenCalledTimes(2);
  await prefetchTracksList(client, { ...home, search: "two" });
  expect(fetchTracksPage).toHaveBeenCalledTimes(3);
  resolveOne({ items: [], nextOffset: null });
  await pendingOne;
});

it("восстанавливает отсутствующий bySku даже если id уже присутствует в byArtist", async () => {
  client.setQueryData(["tracks", "byId", track.id], track);
  client.setQueryData(["tracks", "indexes"], {
    bySku: {},
    byArtist: { artist: [track.id] },
    byGenre: {},
  });
  vi.mocked(fetchTracksPage).mockReturnValue(new Promise(() => {}));
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result, unmount } = renderHook(
    () => useTracksListQuery({ ...home, playlistSkuIds: ["sku"] }),
    { wrapper },
  );
  expect(result.current.isPlaceholderData).toBe(true);
  expect(result.current.data?.[0]?.id).toBe(track.id);
  await waitFor(() =>
    expect(client.getQueryData(["tracks", "indexes"])).toEqual({
      bySku: { sku: "seller" },
      byArtist: { artist: ["seller"] },
      byGenre: { rock: ["seller"] },
    }),
  );
  unmount();
});
