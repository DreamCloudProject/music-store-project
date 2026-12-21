import { apiFetch } from "@/features/auth";
import { z } from "zod";

import type {
  FetchTrackFilterPageInput,
  FilterOption,
  FilterOptionsPageResponse,
  ParsedTrackFiltersRequest,
} from "../api/track-filters.types";

function postBean(body: Record<string, unknown>) {
  return apiFetch(
    new URL(
      `${String(import.meta.env.VITE_API_BASE_URL).replace(/\/$/, "")}/bean/request`,
      location.origin,
    ),
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Site-Context": "site",
        "Lang-Context": "ru",
      },
      body: JSON.stringify(body),
    },
  );
}

function paginateOptions(
  options: FilterOption[],
  offset: number,
  limit: number,
  total?: number,
): FilterOptionsPageResponse {
  const items =
    options.length > limit ? options.slice(offset, offset + limit) : options;
  const knownTotal =
    total ?? (options.length > limit ? options.length : undefined);
  return {
    items,
    nextOffset:
      knownTotal != null
        ? offset + items.length < knownTotal
          ? offset + limit
          : null
        : items.length < limit
          ? null
          : offset + limit,
  };
}

async function fetchArtistProductsPage(
  offset: number,
  limit: number,
): Promise<FilterOptionsPageResponse> {
  const page = limit > 0 ? Math.floor(offset / limit) + 1 : 1;
  const response = await postBean({
    beanId: "productServiceImpl",
    scope: "PROTOTYPE",
    functionName: "searchProducts",
    args: [
      {
        "0": {
          query: {
            "fallIntoCategories._id": { $in: ["artists"] },
          },
          ignoreRegexWrap: [],
          offset,
          limit,
          visiblePages: 10,
          page,
          sortName: "text",
          sortDirection: "ASC",
        },
      },
    ],
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `HTTP ${response.status}`);
  }
  return (
    z
      .looseObject({
        result: z
          .looseObject({
            data: z
              .looseObject({
                content: z
                  .array(
                    z.looseObject({
                      id: z.string(),
                      text: z.string().nullish(),
                      searchTerms: z.string().optional(),
                      translations: z
                        .array(
                          z.looseObject({
                            text: z.string().optional(),
                            lang: z
                              .looseObject({
                                isoCode: z.string().optional(),
                              })
                              .optional(),
                          }),
                        )
                        .default([]),
                    }),
                  )
                  .default([]),
                totalElements: z.number().optional(),
                last: z.boolean().optional(),
              })
              .optional(),
          })
          .optional(),
      })
      .transform(({ result }): FilterOptionsPageResponse => {
        const data = result?.data;
        const items = (data?.content ?? []).map((product) => {
          const ru = product.translations.find(
            (t) => t.lang?.isoCode === "ru",
          )?.text;
          const en = product.translations.find(
            (t) => t.lang?.isoCode === "en",
          )?.text;
          const label =
            product.text?.trim() ||
            ru?.trim() ||
            en?.trim() ||
            product.searchTerms?.split(",")[0]?.trim() ||
            product.id;
          return { value: product.id.trim(), label };
        });
        const total = data?.totalElements ?? items.length;
        return {
          items,
          nextOffset:
            data?.last === true || offset + items.length >= total
              ? null
              : offset + limit,
        };
      })
      .safeParse(await response.json()).data ?? { items: [], nextOffset: null }
  );
}

async function fetchGenreFilterPage(
  offset: number,
  limit: number,
): Promise<FilterOptionsPageResponse> {
  const page = limit > 0 ? Math.floor(offset / limit) + 1 : 1;
  const response = await postBean({
    beanId: "searchManagerServiceImpl",
    scope: "PROTOTYPE",
    functionName: "listFilterValues",
    args: [
      {
        "0": "genre",
        offset,
        limit,
        page,
      },
    ],
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `HTTP ${response.status}`);
  }
  const raw: unknown = await response.json();
  return ((ctx) =>
    z
      .looseObject({
        result: z
          .array(
            z.looseObject({
              id: z.string(),
              value: z
                .looseObject({
                  id: z.string().optional(),
                  translations: z
                    .array(
                      z.looseObject({
                        text: z.string(),
                        lang: z
                          .looseObject({
                            isoCode: z.string().optional(),
                          })
                          .optional(),
                      }),
                    )
                    .default([]),
                })
                .optional(),
            }),
          )
          .default([]),
        total: z.number().optional(),
        totalElements: z.number().optional(),
      })
      .transform(({ result, total, totalElements }) =>
        paginateOptions(
          result
            .map((entry) => {
              const translations = entry.value?.translations ?? [];
              const label =
                translations
                  .find((t) => t.lang?.isoCode === "ru")
                  ?.text?.trim() ||
                translations
                  .find((t) => t.lang?.isoCode === "en")
                  ?.text?.trim() ||
                entry.value?.id ||
                entry.id;
              return { value: entry.id, label };
            })
            .filter((o) => o.value && o.label)
            .sort((a, b) => a.label.localeCompare(b.label, "ru")),
          ctx.offset,
          ctx.limit,
          total ?? totalElements,
        ),
      )
      .safeParse(raw).data ?? { items: [], nextOffset: null })({
    offset,
    limit,
  });
}

export async function fetchTrackFilterPage(
  input: FetchTrackFilterPageInput,
): Promise<FilterOptionsPageResponse> {
  return input.kind === "artists"
    ? fetchArtistProductsPage(input.offset, input.limit)
    : fetchGenreFilterPage(input.offset, input.limit);
}

export function parseTrackFiltersRequestBody(
  body: unknown,
): ParsedTrackFiltersRequest {
  const defaults: ParsedTrackFiltersRequest = {
    attributeId: "",
    offset: 0,
    limit: 5,
    catalogAll: false,
  };
  return (
    z
      .looseObject({
        args: z
          .array(
            z.looseObject({
              "0": z.string().optional(),
              offset: z.number().optional(),
              limit: z.number().optional(),
              page: z.number().optional(),
            }),
          )
          .optional(),
      })
      .transform((bean) => {
        const inner = bean.args?.[0];
        if (!inner?.["0"]) return defaults;
        const catalogAll =
          inner.offset === undefined &&
          inner.limit === undefined &&
          inner.page === undefined;
        return {
          attributeId: inner["0"],
          offset: inner.offset ?? defaults.offset,
          limit: inner.limit ?? defaults.limit,
          catalogAll,
        };
      })
      .safeParse(body).data ?? defaults
  );
}
