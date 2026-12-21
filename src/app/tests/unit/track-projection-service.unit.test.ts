import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { useAuthStore } from "@/features/auth";
import { fetchFavoriteSellerSkuIds } from "@/features/toggle-track-favorite/api/favorite-tracks.api";
import { fetchPlaylistById } from "@/widgets/playlists/api/playlists.api";
import {
  fetchTracksByIds,
  fetchTracksPage,
} from "@/widgets/tracks-catalog/api/tracks.api";

import { createTrackProjectionService } from "../../projection/track-projection-service";

vi.hoisted(() => vi.resetModules());
vi.mock("@/features/toggle-track-favorite/api/favorite-tracks.api", () => ({
  fetchFavoriteSellerSkuIds: vi.fn(),
  fetchAddFavoriteSellerSku: vi.fn(),
  fetchRemoveFavoriteSellerSku: vi.fn(),
}));
vi.mock("@/widgets/tracks-catalog/api/tracks.api", () => ({
  fetchTracksByIds: vi.fn(),
  fetchTracksPage: vi.fn(),
  parseTracksRequestBody: vi.fn(),
}));
vi.mock("@/widgets/playlists/api/playlists.api", () => ({
  fetchPlaylistById: vi.fn(),
  fetchPlaylistsPage: vi.fn(),
  parsePlaylistsRequestBody: vi.fn(),
}));

let client: QueryClient;
let service: ReturnType<typeof createTrackProjectionService>;
beforeEach(() => {
  vi.clearAllMocks();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  useAuthStore.setState({ session: { username: "demo", token: "token" } });
  service = createTrackProjectionService(client);
});
afterEach(() => {
  service.dispose();
  client.clear();
  useAuthStore.setState({ session: null });
});

it("прогревает только missing, demand не повторяет сеть и не пишет канон списка", async () => {
  client.setQueryData(["tracks", "byId", "a"], { id: "a" });
  vi.mocked(fetchFavoriteSellerSkuIds).mockResolvedValue(["a", "b"]);
  vi.mocked(fetchTracksByIds).mockResolvedValue({
    items: [{ id: "b" }],
    nextOffset: null,
  });
  expect(await service.ensureFavorites("prefetch")).toMatchObject({
    status: "ready",
  });
  expect(await service.ensureFavorites()).toMatchObject({ status: "ready" });
  expect(fetchTracksByIds).toHaveBeenCalledExactlyOnceWith(["b"]);
  expect(fetchFavoriteSellerSkuIds).toHaveBeenCalledTimes(1);
  expect(client.getQueriesData({ queryKey: ["tracks", "list"] })).toEqual([]);
  expect(service.getTelemetry().prefetchEfficiency).toBe(1);
});

it("оставляет неполный ответ partial и ошибку состава blocked", async () => {
  vi.mocked(fetchFavoriteSellerSkuIds).mockResolvedValue(["a", "b"]);
  vi.mocked(fetchTracksByIds).mockResolvedValue({
    items: [{ id: "a" }],
    nextOffset: null,
  });
  expect(await service.ensureFavorites()).toMatchObject({
    status: "partial",
    completeness: 0.5,
  });
  client.clear();
  vi.mocked(fetchFavoriteSellerSkuIds).mockRejectedValue(new Error("offline"));
  expect(await service.ensureFavorites()).toMatchObject({ status: "blocked" });
  expect(client.getQueryData(["tracks", "favorites", "demo"])).toBeUndefined();
});

it("logout и повторный login с тем же именем запрещают старый ingest", async () => {
  vi.mocked(fetchFavoriteSellerSkuIds).mockResolvedValue(["a"]);
  let resolve!: (value: Awaited<ReturnType<typeof fetchTracksByIds>>) => void;
  let started!: () => void;
  const loading = new Promise<void>((done) => {
    started = done;
  });
  vi.mocked(fetchTracksByIds).mockImplementation(() => {
    started();
    return new Promise((done) => {
      resolve = done;
    });
  });
  const pending = service.ensureFavorites();
  const aborted = expect(pending).rejects.toMatchObject({ name: "AbortError" });
  await loading;
  useAuthStore.setState({ session: null });
  client.clear();
  useAuthStore.setState({ session: { username: "demo", token: "token" } });
  resolve({ items: [{ id: "a" }], nextOffset: null });
  await aborted;
  expect(client.getQueryData(["tracks", "byId", "a"])).toBeUndefined();
  expect(service.getTelemetry().generation).toBe(2);
});

it("gate плейлиста подтверждает окно каноном с поиском, не первыми SKU состава", async () => {
  vi.mocked(fetchPlaylistById).mockResolvedValue({
    id: "p",
    title: "Playlist",
    skuIds: ["sku1", "sku2"],
  });
  vi.mocked(fetchTracksPage).mockResolvedValue({
    items: [{ id: "seller2", embeddedSku: { id: "sku2" } }],
    nextOffset: null,
  });
  const result = await service.ensurePlaylist("p", " match ");
  expect(result).toMatchObject({
    status: "ready",
    requiredReferences: ["seller2"],
  });
  expect(fetchTracksPage).toHaveBeenCalledWith({
    search: "match",
    artists: [],
    genres: [],
    playlistSkuIds: ["sku1", "sku2"],
    offset: 0,
    limit: 10,
  });
  expect(service.getTelemetry().measurements[0]?.canonicalConfirmation).toBe(1);
  await service.ensurePlaylist("p", "match");
  expect(fetchTracksPage).toHaveBeenCalledTimes(1);
  expect(fetchTracksByIds).not.toHaveBeenCalled();
});
