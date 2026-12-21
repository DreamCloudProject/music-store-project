import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, it, vi } from "vitest";

import { fetchPlaylistsPage } from "../../api/playlists.api";
import { usePlaylistsQuery } from "../../api/playlists.query";
import type { PlaylistsPageResponse } from "../../api/playlists.types";

vi.hoisted(() => vi.resetModules());

vi.mock("../../api/playlists.api", () => ({
  fetchPlaylistsPage: vi.fn(),
}));

it("показывает byId как placeholder, не записывая его в канон списка", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const cached = { id: "cached", title: "Cached", skuIds: ["sku"] };
  const canonical = { id: "canonical", title: "Canonical", skuIds: [] };
  client.setQueryData(["playlists", "byId", cached.id], cached);
  let resolve!: (page: PlaylistsPageResponse) => void;
  vi.mocked(fetchPlaylistsPage).mockReturnValue(
    new Promise((done) => {
      resolve = done;
    }),
  );
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result, unmount } = renderHook(() => usePlaylistsQuery(), {
    wrapper,
  });
  expect(result.current.data).toEqual([cached]);
  expect(result.current.isPlaceholderData).toBe(true);
  expect(client.getQueryData(["playlists", "list"])).toBeUndefined();
  await act(async () => {
    resolve({ items: [canonical], nextOffset: null });
    await client.getQueryCache().find({ queryKey: ["playlists", "list"] })
      ?.promise;
  });
  expect(result.current.error).toBeNull();
  await waitFor(() => expect(result.current.isPlaceholderData).toBe(false));
  expect(result.current.data).toEqual([canonical]);
  expect(client.getQueryData(["playlists", "byId", canonical.id])).toEqual(
    canonical,
  );
  unmount();
  client.clear();
});
