import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiFetch } from "@/features/auth";

import {
  fetchPlaylistById,
  fetchPlaylistsPage,
  parsePlaylistsRequestBody,
} from "../../api/playlists.api";

vi.hoisted(() => vi.resetModules());

vi.mock("@/features/auth", () => ({
  apiFetch: vi.fn(),
}));

const mockedApiFetch = vi.mocked(apiFetch);

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("playlists.api", () => {
  beforeEach(() => {
    mockedApiFetch.mockReset();
  });

  it("fetchPlaylistsPage маппит названия по приоритету, чистит skuIds и вычисляет nextOffset", async () => {
    mockedApiFetch.mockResolvedValue(
      jsonResponse({
        result: {
          data: {
            content: [
              { id: " p1 ", text: "  Хит-парад  ", skuIds: [" s1 ", ""] },
              {
                id: "p2",
                text: null,
                translations: [{ text: "Русский", lang: { isoCode: "ru" } }],
                skuIds: ["s2"],
              },
              {
                id: "p3",
                translations: [{ text: "Top", lang: { isoCode: "en" } }],
              },
              { id: "p4", searchTerms: "Тег, ещё" },
              { id: "p5" },
            ],
            totalElements: 12,
          },
        },
      }),
    );

    const page = await fetchPlaylistsPage({ offset: 0, limit: 5 });
    expect(page).toEqual({
      items: [
        { id: "p1", title: "Хит-парад", skuIds: ["s1"] },
        { id: "p2", title: "Русский", skuIds: ["s2"] },
        { id: "p3", title: "Top", skuIds: [] },
        { id: "p4", title: "Тег", skuIds: [] },
        { id: "p5", title: "p5", skuIds: [] },
      ],
      nextOffset: 5,
    });
  });

  it("fetchPlaylistsPage возвращает nextOffset: null в конце списка и бросает при ошибке HTTP", async () => {
    mockedApiFetch.mockResolvedValueOnce(
      jsonResponse({
        result: {
          data: { content: [{ id: "p1", text: "One" }], totalElements: 1 },
        },
      }),
    );
    const page = await fetchPlaylistsPage({ offset: 0, limit: 0 });
    expect(page.nextOffset).toBeNull();

    mockedApiFetch.mockResolvedValueOnce(
      new Response("Server error", { status: 500 }),
    );
    await expect(fetchPlaylistsPage({ offset: 0, limit: 5 })).rejects.toThrow(
      "Server error",
    );

    mockedApiFetch.mockResolvedValueOnce(new Response("", { status: 404 }));
    await expect(fetchPlaylistsPage({ offset: 0, limit: 5 })).rejects.toThrow(
      "HTTP 404",
    );
  });

  it("fetchPlaylistById возвращает плейлист по id или бросает ошибку при несовпадении", async () => {
    mockedApiFetch.mockResolvedValueOnce(
      jsonResponse({
        result: {
          data: { content: [{ id: "pl-1", text: "Мой" }], totalElements: 1 },
        },
      }),
    );
    expect(await fetchPlaylistById("pl-1")).toEqual({
      id: "pl-1",
      title: "Мой",
      skuIds: [],
    });

    mockedApiFetch.mockResolvedValueOnce(
      jsonResponse({
        result: {
          data: { content: [{ id: "other", text: "Чужой" }], totalElements: 1 },
        },
      }),
    );
    await expect(fetchPlaylistById("pl-1")).rejects.toThrow(
      "playlist not found",
    );
  });

  it("parsePlaylistsRequestBody разбирает id, _id, catalogAll и невалидное тело", () => {
    expect(parsePlaylistsRequestBody(null)).toEqual({
      offset: 0,
      limit: 5,
      catalogAll: false,
    });
    expect(
      parsePlaylistsRequestBody({
        args: [{ "0": { query: { _id: "pl-1" } } }],
      }),
    ).toEqual({
      offset: 0,
      limit: 5,
      catalogAll: true,
      id: "pl-1",
    });
    expect(
      parsePlaylistsRequestBody({
        args: [
          { "0": { offset: 5, limit: 10, page: 2, query: { id: "pl-2" } } },
        ],
      }),
    ).toEqual({
      offset: 5,
      limit: 10,
      catalogAll: false,
      id: "pl-2",
    });
  });
});
