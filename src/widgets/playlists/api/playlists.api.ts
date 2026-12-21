import { z } from "zod";

import { apiFetch } from "@/features/auth";

import type {
  FetchPlaylistsPageInput,
  ParsedPlaylistsRequest,
  Playlist,
  PlaylistsPageResponse,
} from "../api/playlists.types";

const cmsProductSchema = z.looseObject({
  id: z.string(),
  text: z.string().nullish(),
  searchTerms: z.string().optional(),
  skuIds: z.array(z.string()).default([]),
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
});

function titleFromProduct(product: z.infer<typeof cmsProductSchema>): string {
  const ru = product.translations.find((t) => t.lang?.isoCode === "ru")?.text;
  const en = product.translations.find((t) => t.lang?.isoCode === "en")?.text;
  return (
    product.text?.trim() ||
    ru?.trim() ||
    en?.trim() ||
    product.searchTerms?.split(",")[0]?.trim() ||
    product.id
  );
}

function toPlaylist(product: z.infer<typeof cmsProductSchema>): Playlist {
  return {
    id: product.id.trim(),
    title: titleFromProduct(product),
    skuIds: product.skuIds.map((id) => id.trim()).filter(Boolean),
  };
}

function parsePlaylistsPayload(
  raw: unknown,
  pagination?: { offset: number; limit: number },
): PlaylistsPageResponse {
  return ((offset, limit) =>
    z
      .looseObject({
        result: z
          .object({
            data: z
              .object({
                content: z.array(cmsProductSchema).default([]),
                totalElements: z.number().default(0),
              })
              .default({ content: [], totalElements: 0 }),
          })
          .default({ data: { content: [], totalElements: 0 } }),
      })
      .transform(({ result }): PlaylistsPageResponse => {
        const items = result.data.content.map(toPlaylist);
        if (pagination == null) {
          return { items, nextOffset: null };
        }
        const total = result.data.totalElements || items.length;
        return {
          items,
          nextOffset: offset + items.length < total ? offset + limit : null,
        };
      })
      .safeParse(raw).data ?? { items: [], nextOffset: null })(
    pagination?.offset ?? 0,
    pagination?.limit ?? 0,
  );
}

function postSearchProducts(inner: Record<string, unknown>) {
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
      body: JSON.stringify({
        beanId: "productServiceImpl",
        scope: "PROTOTYPE",
        functionName: "searchProducts",
        args: [{ "0": inner }],
      }),
    },
  );
}

/** CMS: productServiceImpl.searchProducts в category `playlists`. */
export async function fetchPlaylistsPage(
  input: FetchPlaylistsPageInput,
): Promise<PlaylistsPageResponse> {
  const { offset, limit, id } = input;
  const page = limit > 0 ? Math.floor(offset / limit) + 1 : 1;
  const response = await postSearchProducts({
    query: {
      "fallIntoCategories._id": { $in: ["playlists"] },
      ...(id ? { _id: id } : {}),
    },
    ignoreRegexWrap: [],
    offset,
    limit,
    visiblePages: 10,
    page,
    sortName: "text",
    sortDirection: "ASC",
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `HTTP ${response.status}`);
  }
  return parsePlaylistsPayload(await response.json(), { offset, limit });
}

export async function fetchPlaylistById(id: string): Promise<Playlist> {
  const page = await fetchPlaylistsPage({ offset: 0, limit: 1, id });
  const playlist = page.items[0];
  if (!playlist || playlist.id !== id) {
    throw new Error("playlist not found");
  }
  return playlist;
}

/** Разбор тела POST bean `productServiceImpl.searchProducts` — для MSW. */
export function parsePlaylistsRequestBody(
  body: unknown,
): ParsedPlaylistsRequest {
  const defaults: ParsedPlaylistsRequest = {
    offset: 0,
    limit: 5,
    catalogAll: false,
  };
  return (
    z
      .looseObject({
        args: z
          .array(
            z.object({
              "0": z
                .looseObject({
                  offset: z.number().optional(),
                  limit: z.number().optional(),
                  page: z.number().optional(),
                  query: z
                    .looseObject({
                      _id: z.string().optional(),
                      id: z.string().optional(),
                    })
                    .optional(),
                })
                .optional(),
            }),
          )
          .optional(),
      })
      .transform((bean) => {
        const inner = bean.args?.[0]?.["0"];
        if (!inner) return defaults;
        const catalogAll =
          inner.offset === undefined &&
          inner.limit === undefined &&
          inner.page === undefined;
        const id = inner.query?._id ?? inner.query?.id;
        return {
          offset: inner.offset ?? defaults.offset,
          limit: inner.limit ?? defaults.limit,
          catalogAll,
          ...(id ? { id } : {}),
        };
      })
      .safeParse(body).data ?? defaults
  );
}
