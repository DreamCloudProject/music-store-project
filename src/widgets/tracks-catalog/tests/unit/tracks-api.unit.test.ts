import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiFetch } from "@/features/auth";

import {
  fetchTracksByIds,
  fetchTracksPage,
  parseTracksRequestBody,
} from "../../api/tracks.api";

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

describe("tracks.api", () => {
  beforeEach(() => {
    mockedApiFetch.mockReset();
  });

  it("fetchTracksPage возвращает пустую страницу без запроса при пустом playlistSkuIds", async () => {
    const res = await fetchTracksPage({
      offset: 0,
      limit: 10,
      playlistSkuIds: [],
    });
    expect(res).toEqual({ items: [], nextOffset: null });
    expect(mockedApiFetch).not.toHaveBeenCalled();
  });

  it("fetchTracksPage собирает фильтры (1 артист, жанры, поиск, older) и вычисляет nextOffset", async () => {
    mockedApiFetch.mockResolvedValue(
      jsonResponse({
        result: {
          data: {
            content: [{ id: "t-1", name: "Track 1" }],
            totalElements: 15,
          },
        },
      }),
    );

    const res = await fetchTracksPage({
      offset: 0,
      limit: 10,
      artists: ["a-1"],
      genres: ["rock", "jazz"],
      search: "  demo  ",
      playlistSkuIds: ["sku-1", "sku-2"],
      year: "older",
    });

    expect(res).toEqual({
      items: [{ id: "t-1", name: "Track 1" }],
      nextOffset: 10,
    });
    const init = mockedApiFetch.mock.calls[0]?.[1];
    const body = JSON.parse(String(init?.body)) as {
      args: [{ "0": Record<string, unknown> }];
    };
    const searchArgs = body.args[0]["0"];
    expect(searchArgs.query).toMatchObject({
      isPublishedForSale: true,
      "productsRef.id": "a-1",
      genre: "rock|jazz",
      "embeddedSku.id": "sku-1|sku-2",
    });
    expect(searchArgs.searchTerm).toBe("demo");
    expect(searchArgs.filteringStrategy).toBe("EXCLUDE");
    expect(searchArgs.sortDirection).toBe("ASC");
  });

  it("fetchTracksPage использует $in для нескольких артистов, INCLUDE без search и DESC для newer", async () => {
    mockedApiFetch.mockResolvedValue(
      jsonResponse({
        result: {
          data: {
            content: [{ id: "t-2" }],
            totalElements: 1,
          },
        },
      }),
    );

    const res = await fetchTracksPage({
      offset: 0,
      limit: 0,
      artists: ["a-1", "a-2"],
      year: "newer",
    });

    expect(res.nextOffset).toBeNull();
    const init = mockedApiFetch.mock.calls[0]?.[1];
    const body = JSON.parse(String(init?.body)) as {
      args: [{ "0": Record<string, unknown> }];
    };
    const searchArgs = body.args[0]["0"];
    expect(searchArgs.query).toMatchObject({
      "productsRef.id": { $in: ["a-1", "a-2"] },
    });
    expect(searchArgs.filteringStrategy).toBe("INCLUDE");
    expect(searchArgs.sortDirection).toBe("DESC");
  });

  it("бросает ошибку при HTTP-статусе != 2xx и при result: null", async () => {
    mockedApiFetch.mockResolvedValueOnce(
      new Response("Service down", { status: 503 }),
    );
    await expect(fetchTracksPage({ offset: 0, limit: 5 })).rejects.toThrow(
      "Service down",
    );

    mockedApiFetch.mockResolvedValueOnce(new Response("", { status: 500 }));
    await expect(fetchTracksPage({ offset: 0, limit: 5 })).rejects.toThrow(
      "HTTP 500",
    );

    mockedApiFetch.mockResolvedValueOnce(jsonResponse({ result: null }));
    await expect(fetchTracksPage({ offset: 0, limit: 5 })).rejects.toThrow(
      "CMS search returned null result",
    );
  });

  it("fetchTracksByIds дедуплицирует id и возвращает пустой результат без запроса на пустом входе", async () => {
    expect(await fetchTracksByIds(["", ""])).toEqual({
      items: [],
      nextOffset: null,
    });
    expect(mockedApiFetch).not.toHaveBeenCalled();

    mockedApiFetch.mockResolvedValue(
      jsonResponse({
        result: {
          data: { content: [{ id: "t-1" }], totalElements: 1 },
        },
      }),
    );
    const res = await fetchTracksByIds(["t-1", "t-1", "t-2"]);
    expect(res).toEqual({ items: [{ id: "t-1" }], nextOffset: null });
    const body = JSON.parse(String(mockedApiFetch.mock.calls[0]?.[1]?.body));
    expect(body.args[0]["0"].query.id).toBe("t-1|t-2");
  });

  it("parseTracksRequestBody разбирает $in, pipe-строки, сортировку, catalogAll и невалидный вход", () => {
    expect(parseTracksRequestBody(null)).toEqual({
      offset: 0,
      limit: 10,
      artists: [],
      genres: [],
      catalogAll: false,
    });

    expect(
      parseTracksRequestBody({
        args: [
          {
            "0": {
              searchTerm: "rock",
              offset: 10,
              limit: 20,
              sortDirection: "DESC",
              query: {
                "productsRef.id": { $in: ["a1", " a2 "] },
                genre: "rock|pop",
                id: "1|2",
                "embeddedSku.id": "s1|s2",
              },
            },
          },
        ],
      }),
    ).toEqual({
      offset: 10,
      limit: 20,
      search: "rock",
      artists: ["a1", "a2"],
      genres: ["rock", "pop"],
      ids: ["1", "2"],
      playlistSkuIds: ["s1", "s2"],
      year: "newer",
      catalogAll: false,
    });

    expect(
      parseTracksRequestBody({
        args: [
          {
            "0": {
              sortDirection: "ASC",
              query: { artist: "art-fallback" },
            },
          },
        ],
      }),
    ).toMatchObject({
      artists: ["art-fallback"],
      year: "older",
      catalogAll: true,
    });

    expect(
      parseTracksRequestBody({
        args: [
          {
            "0": {
              query: { "productsRef.id": "a1|a2" },
            },
          },
        ],
      }).artists,
    ).toEqual(["a1", "a2"]);
  });
});
