import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiFetch } from "@/features/auth";

import {
  fetchTrackFilterPage,
  parseTrackFiltersRequestBody,
} from "../../api/track-filters.api";
import {
  usePotentialFilterOptionsQuery,
  useTrackFilterOptionsQuery,
} from "../../api/track-filters.query";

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

describe("track-filters.api", () => {
  beforeEach(() => {
    mockedApiFetch.mockReset();
  });

  it("fetchTrackFilterPage (artists) выбирает приоритет label и вычисляет nextOffset", async () => {
    mockedApiFetch.mockResolvedValue(
      jsonResponse({
        result: {
          data: {
            content: [
              { id: " a1 ", text: "  Кино  " },
              {
                id: "a2",
                text: null,
                translations: [{ text: "Джаз-бэнд", lang: { isoCode: "ru" } }],
              },
              {
                id: "a3",
                translations: [{ text: "Queen", lang: { isoCode: "en" } }],
              },
              { id: "a4", searchTerms: "Тег1, Тег2" },
              { id: "a5" },
            ],
            totalElements: 10,
            last: false,
          },
        },
      }),
    );

    const res = await fetchTrackFilterPage({
      kind: "artists",
      offset: 0,
      limit: 5,
    });
    expect(res).toEqual({
      items: [
        { value: "a1", label: "Кино" },
        { value: "a2", label: "Джаз-бэнд" },
        { value: "a3", label: "Queen" },
        { value: "a4", label: "Тег1" },
        { value: "a5", label: "a5" },
      ],
      nextOffset: 5,
    });
  });

  it("fetchTrackFilterPage (artists) возвращает nextOffset: null на last: true и бросает при ошибке HTTP", async () => {
    mockedApiFetch.mockResolvedValueOnce(
      jsonResponse({
        result: { data: { content: [{ id: "a1", text: "A" }], last: true } },
      }),
    );
    const res = await fetchTrackFilterPage({
      kind: "artists",
      offset: 0,
      limit: 0,
    });
    expect(res.nextOffset).toBeNull();

    mockedApiFetch.mockResolvedValueOnce(new Response("Bad", { status: 500 }));
    await expect(
      fetchTrackFilterPage({ kind: "artists", offset: 0, limit: 5 }),
    ).rejects.toThrow("Bad");
  });

  it("fetchTrackFilterPage (genres) запрашивает весь справочник, сортирует по ru и режет глобальную страницу", async () => {
    mockedApiFetch.mockResolvedValue(
      jsonResponse({
        result: [
          {
            id: "g2",
            value: {
              id: "pop",
              translations: [{ text: "Рок", lang: { isoCode: "ru" } }],
            },
          },
          {
            id: "g1",
            value: {
              translations: [{ text: "Ambient", lang: { isoCode: "en" } }],
            },
          },
          { id: "g3", value: { id: "jazz" } },
          {
            id: "g5",
            value: {
              translations: [{ text: "Блюз", lang: { isoCode: "ru" } }],
            },
          },
          { id: "g4" },
        ],
      }),
    );

    const sortedLabels = ["Рок", "Ambient", "jazz", "Блюз"].sort((a, b) =>
      a.localeCompare(b, "ru"),
    );
    const res = await fetchTrackFilterPage({
      kind: "genres",
      offset: 1,
      limit: 2,
    });

    expect(res.items.map((o) => o.label)).toEqual(sortedLabels.slice(1, 3));
    expect(res.nextOffset).toBe(3);
    const requestBody = JSON.parse(
      String(mockedApiFetch.mock.calls[0]?.[1]?.body),
    ) as { args: unknown[] };
    expect(requestBody.args).toEqual([{ "0": "genre" }]);
  });

  it("fetchTrackFilterPage (genres) обрабатывает пустой/ошибочный ответ и известное total", async () => {
    mockedApiFetch.mockResolvedValueOnce(
      jsonResponse({
        result: [{ id: "g1", value: { id: "rock" } }],
        totalElements: 1,
      }),
    );
    const res = await fetchTrackFilterPage({
      kind: "genres",
      offset: 0,
      limit: 5,
    });
    expect(res).toEqual({
      items: [{ value: "g1", label: "rock" }],
      nextOffset: null,
    });

    mockedApiFetch.mockResolvedValueOnce(new Response("", { status: 502 }));
    await expect(
      fetchTrackFilterPage({ kind: "genres", offset: 0, limit: 5 }),
    ).rejects.toThrow("HTTP 502");
  });

  it("parseTrackFiltersRequestBody разбирает валидное и невалидное тело", () => {
    expect(parseTrackFiltersRequestBody(null)).toEqual({
      attributeId: "",
      offset: 0,
      limit: 5,
      catalogAll: false,
    });
    expect(parseTrackFiltersRequestBody({ args: [{ "0": "genre" }] })).toEqual({
      attributeId: "genre",
      offset: 0,
      limit: 5,
      catalogAll: true,
    });
    expect(
      parseTrackFiltersRequestBody({
        args: [{ "0": "genre", offset: 5, limit: 10, page: 2 }],
      }),
    ).toEqual({
      attributeId: "genre",
      offset: 5,
      limit: 10,
      catalogAll: false,
    });
  });
});

describe("track-filters.query", () => {
  beforeEach(() => {
    mockedApiFetch.mockReset();
  });

  it("useTrackFilterOptionsQuery загружает опции и вычищает совпавшие из potential-кеша", async () => {
    mockedApiFetch.mockResolvedValue(
      jsonResponse({
        result: {
          data: {
            content: [{ id: "a1", text: "Артист 1" }],
            totalElements: 1,
            last: true,
          },
        },
      }),
    );

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    client.setQueryData(
      ["track-filters", "artists", "potential"],
      [
        { value: "a1", label: "Старый 1" },
        { value: "a-other", label: "Другой" },
      ],
    );
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(
      () => ({
        options: useTrackFilterOptionsQuery("artists"),
        potential: usePotentialFilterOptionsQuery("artists"),
      }),
      { wrapper },
    );

    await waitFor(() =>
      expect(result.current.options.data).toEqual([
        { value: "a1", label: "Артист 1" },
      ]),
    );
    expect(
      client.getQueryData(["track-filters", "artists", "potential"]),
    ).toEqual([{ value: "a-other", label: "Другой" }]);
  });
});
