import { http, HttpResponse } from "msw";
import { z } from "zod";

import { parsePlaylistsRequestBody } from "@/widgets/playlists";
import { parseTrackFiltersRequestBody } from "@/widgets/tracks-filters";
import {
  filterTracksForUi,
  parseTracksRequestBody,
  type CmsSearchResultPayload,
  type CmsSellerSkuItem,
} from "@/widgets/tracks-catalog";
import {
  authHttpHandlers,
  handleAuthBean,
  requestUserEmail,
  unauthorizedIfInvalidBearer,
} from "../../tests/mocks/auth.handlers";

const favoritesByUser = new Map<string, Set<string>>();

function persistFavorites() {
  if (import.meta.env.MODE === "test") return;
  if (typeof sessionStorage === "undefined") return;
  sessionStorage.setItem(
    "msw-favorites",
    JSON.stringify(
      [...favoritesByUser.entries()].map(([email, ids]) => [email, [...ids]]),
    ),
  );
}

(() => {
  if (import.meta.env.MODE === "test") return;
  if (typeof sessionStorage === "undefined") return;
  const stored = z
    .array(z.tuple([z.string(), z.array(z.string())]))
    .safeParse(
      JSON.parse(sessionStorage.getItem("msw-favorites") ?? "[]"),
    ).data;
  for (const [email, ids] of stored ?? []) {
    favoritesByUser.set(email, new Set(ids));
  }
})();

function favoriteIdsFor(request: Request) {
  const email = requestUserEmail(request) ?? "";
  const existing = favoritesByUser.get(email);
  if (existing) return existing;
  const created = new Set<string>();
  favoritesByUser.set(email, created);
  return created;
}

/** MSW: 10s…60s. n — длина этой выдачи, total — полный набор этой сущности. Vitest и Playwright без паузы. */
async function delayByEntityCount(request: Request, n: number, total: number) {
  if (import.meta.env.MODE === "test") return;
  if (request.headers.get("x-e2e") === "1") return;
  const issued = Math.max(0, n);
  const universe = Math.max(issued, total, 1);
  await new Promise((resolve) =>
    setTimeout(
      resolve,
      10_000 + (50_000 * Math.log(1 + issued)) / Math.log(1 + universe),
    ),
  );
}

let cmsCatalogPromise: Promise<CmsSearchResultPayload> | null = null;

async function loadCmsCatalogFromPublic(): Promise<CmsSearchResultPayload> {
  cmsCatalogPromise ??= (async () => {
    const base = new URL(import.meta.env.BASE_URL, location.origin);
    const primary = await fetch(new URL("tracks.json", base));
    if (primary.ok) {
      return (await primary.json()) as CmsSearchResultPayload;
    }
    const sample = await fetch(new URL("tracks.sample.json", base));
    if (!sample.ok) {
      throw new Error(`Failed to load tracks catalog: ${primary.status}`);
    }
    return (await sample.json()) as CmsSearchResultPayload;
  })();
  try {
    return await cmsCatalogPromise;
  } catch (error) {
    cmsCatalogPromise = null;
    throw error;
  }
}

async function loadPlaylistsFromPublic(): Promise<unknown> {
  const response = await fetch(
    new URL(
      "playlists.json",
      new URL(import.meta.env.BASE_URL, location.origin),
    ),
  );
  return response.json();
}

function withDemoAudio(item: CmsSellerSkuItem): CmsSellerSkuItem {
  if (item.documentURLs?.some((doc) => doc.url?.trim())) return item;
  return {
    ...item,
    documentURLs: [
      {
        url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
        name: "demo.mp3",
        type: "audio/mpeg",
      },
    ],
  };
}

function withFavorite(
  item: CmsSellerSkuItem,
  favoriteIds: Set<string>,
): CmsSellerSkuItem {
  const withAudio = withDemoAudio(item);
  const favorite = favoriteIds.has(withAudio.id);
  const attributeValues = [
    ...(withAudio.attributeValues ?? []).filter(
      (av) => av.attributeId !== "favorite",
    ),
    {
      attributeId: "favorite",
      value: favorite ? "true" : "false",
    },
  ];
  return { ...withAudio, favorite, attributeValues };
}

function filterAndPaginate(
  cmsPayload: CmsSearchResultPayload,
  parsed: ReturnType<typeof parseTracksRequestBody>,
  favoriteIds: Set<string>,
) {
  let cmsItems = (cmsPayload.result?.data?.content ?? []).map((item) =>
    withFavorite(item, favoriteIds),
  );
  if (parsed.ids?.length) {
    const byId = new Map(cmsItems.map((item) => [item.id, item]));
    cmsItems = parsed.ids.flatMap((id) => {
      const item = byId.get(id);
      return item ? [item] : [];
    });
  }
  const filtered = filterTracksForUi(cmsItems, {
    artists: parsed.artists ?? [],
    genres: parsed.genres ?? [],
    year: parsed.year ?? "",
    search: parsed.search ?? "",
    playlistSkuIds: parsed.playlistSkuIds,
  });

  if (parsed.catalogAll) {
    return {
      content: filtered,
      totalElements: filtered.length,
      nextOffset: null as number | null,
    };
  }

  const content = filtered.slice(parsed.offset, parsed.offset + parsed.limit);
  const nextOffset =
    parsed.offset + content.length < filtered.length
      ? parsed.offset + parsed.limit
      : null;
  return { content, totalElements: filtered.length, nextOffset };
}

export const handlers = [
  ...authHttpHandlers,
  http.post("*/api/v1/bean/request", async ({ request }) => {
    const body: unknown = await request.json();

    const authResponse = handleAuthBean(body);
    if (authResponse) return authResponse;

    const unauthorized = unauthorizedIfInvalidBearer(request);
    if (unauthorized) return unauthorized;

    const favoriteIds = favoriteIdsFor(request);

    const bean = z
      .looseObject({
        beanId: z.string().optional(),
        functionName: z.string().optional(),
        args: z
          .array(
            z.looseObject({
              "0": z
                .union([z.string(), z.boolean(), z.looseObject({})])
                .optional(),
              "1": z.boolean().optional(),
            }),
          )
          .optional(),
      })
      .safeParse(body).data;

    if (bean?.functionName === "searchProducts") {
      const categoryId = z
        .looseObject({
          args: z
            .array(
              z.looseObject({
                "0": z
                  .looseObject({
                    query: z
                      .looseObject({
                        "fallIntoCategories._id": z
                          .looseObject({
                            $in: z.array(z.string()).optional(),
                          })
                          .optional(),
                      })
                      .optional(),
                  })
                  .optional(),
              }),
            )
            .optional(),
        })
        .safeParse(body).data?.args?.[0]?.["0"]?.query?.[
        "fallIntoCategories._id"
      ]?.$in?.[0];

      if (categoryId === "artists") {
        const parsed = parsePlaylistsRequestBody(body);
        const cmsItems =
          (await loadCmsCatalogFromPublic()).result?.data?.content ?? [];
        const byId = new Map<string, string>();
        for (const item of cmsItems) {
          for (const ref of item.productsRef ?? []) {
            const name = ref.name?.trim();
            if (ref.id && name) byId.set(ref.id, name);
          }
        }
        const all = [...byId.entries()]
          .map(([id, name]) => ({
            id,
            text: name,
            searchTerms: `${name},${name}`,
            translations: [{ text: name, lang: { isoCode: "ru" as const } }],
            skuIds: [] as string[],
          }))
          .sort((a, b) => a.text.localeCompare(b.text, "ru"));
        const content = parsed.catalogAll
          ? all
          : all.slice(parsed.offset, parsed.offset + parsed.limit);
        await delayByEntityCount(request, content.length, all.length);
        return HttpResponse.json({
          result: {
            data: {
              content,
              totalElements: all.length,
              last:
                parsed.catalogAll ||
                parsed.offset + content.length >= all.length,
              number:
                parsed.limit > 0 ? Math.floor(parsed.offset / parsed.limit) : 0,
              size: parsed.catalogAll ? all.length : parsed.limit,
            },
          },
        });
      }

      const payload = z
        .looseObject({
          result: z
            .looseObject({
              data: z
                .looseObject({
                  content: z.array(z.unknown()).default([]),
                })
                .optional(),
            })
            .optional(),
        })
        .safeParse(await loadPlaylistsFromPublic()).data;
      const parsed = parsePlaylistsRequestBody(body);
      const all = payload?.result?.data?.content ?? [];
      const filtered = parsed.id
        ? all.filter(
            (item) =>
              z.looseObject({ id: z.string() }).safeParse(item).data?.id ===
              parsed.id,
          )
        : all;
      const totalElements = filtered.length;
      const content = parsed.catalogAll
        ? filtered
        : filtered.slice(parsed.offset, parsed.offset + parsed.limit);
      await delayByEntityCount(request, content.length, all.length);
      return HttpResponse.json({
        result: {
          pages: [],
          data: {
            content,
            totalElements,
            last:
              parsed.catalogAll ||
              parsed.offset + content.length >= totalElements,
            number:
              parsed.limit > 0 ? Math.floor(parsed.offset / parsed.limit) : 0,
            size: parsed.catalogAll ? totalElements : parsed.limit,
          },
        },
      });
    }

    if (bean?.functionName === "getFavoriteSellerSKUs") {
      const cmsItems =
        (await loadCmsCatalogFromPublic()).result?.data?.content ?? [];
      const byId = new Map(cmsItems.map((item) => [item.id, item]));
      const result = [...favoriteIds].map((id) =>
        withFavorite(byId.get(id) ?? { id }, favoriteIds),
      );
      await delayByEntityCount(request, result.length, favoriteIds.size);
      return HttpResponse.json({ result });
    }

    if (bean?.functionName === "addFavoriteSellerSKU") {
      const id = z.string().safeParse(bean.args?.[0]?.["0"]).data;
      if (!id) {
        return HttpResponse.json({ result: null }, { status: 400 });
      }
      favoriteIds.add(id);
      persistFavorites();
      await delayByEntityCount(request, 1, Math.max(favoriteIds.size, 1));
      return HttpResponse.json({ result: [...favoriteIds] });
    }

    if (bean?.functionName === "removeFavoriteSellerSKU") {
      const id = z.string().safeParse(bean.args?.[0]?.["0"]).data;
      if (!id) {
        return HttpResponse.json({ result: null }, { status: 400 });
      }
      favoriteIds.delete(id);
      persistFavorites();
      await delayByEntityCount(request, 1, Math.max(favoriteIds.size, 1));
      return HttpResponse.json({ result: null });
    }

    if (bean?.functionName === "simpleFilterValues") {
      const parsed = parseTrackFiltersRequestBody(body);
      if (!parsed.attributeId) {
        await delayByEntityCount(request, 0, 1);
        return HttpResponse.json({ result: [], totalElements: 0 });
      }
      const cmsItems =
        (await loadCmsCatalogFromPublic()).result?.data?.content ?? [];
      const byId = new Map<string, string>();
      for (const item of cmsItems) {
        const artistAv = item.attributeValues?.find(
          (av) => av.attributeId === "artist",
        );
        if (artistAv?.id && artistAv.value) {
          byId.set(artistAv.id, artistAv.value);
        }
      }
      const result = [...byId.entries()]
        .map(([id, value]) => ({
          id,
          filterId: "artist",
          count: null,
          value,
          step: null,
          min: null,
          max: null,
        }))
        .sort((a, b) => a.value.localeCompare(b.value, "ru"));
      const content = parsed.catalogAll
        ? result
        : result.slice(parsed.offset, parsed.offset + parsed.limit);
      await delayByEntityCount(request, content.length, result.length);
      return HttpResponse.json({
        result: content,
        totalElements: result.length,
      });
    }

    if (bean?.functionName === "listFilterValues") {
      const parsed = parseTrackFiltersRequestBody(body);
      if (!parsed.attributeId) {
        await delayByEntityCount(request, 0, 1);
        return HttpResponse.json({ result: [], totalElements: 0 });
      }
      const cmsPayload = await loadCmsCatalogFromPublic();
      const cmsItems = cmsPayload.result?.data?.content ?? [];
      const genreLabels =
        z
          .looseObject({
            genreLabels: z.record(z.string(), z.string()).default({}),
          })
          .safeParse(cmsPayload).data?.genreLabels ?? {};
      const genreSet = new Set<string>();
      for (const item of cmsItems) {
        const genre = item.attributeValues?.find(
          (av) => av.attributeId === "genre",
        )?.value;
        if (genre) genreSet.add(genre);
      }
      const result = [...genreSet]
        .sort((a, b) => a.localeCompare(b, "ru"))
        .map((id) => ({
          id,
          filterId: null,
          count: "1",
          value: {
            id,
            fallIntoAttributes: [
              {
                id: "genre",
                name: "",
                repositoryName: "attributeRepository",
              },
            ],
            searchTerms: `${genreLabels[id] ?? id},${genreLabels[id] ?? id}`,
            imageURLs: [],
            translations: [
              {
                id: `translation-${id}-ru`,
                text: genreLabels[id] ?? id,
                lang: {
                  id: "lang3",
                  name: "Russian",
                  isoCode: "ru",
                  translations: [],
                  fallIntoObjects: [],
                },
                fallIntoObjects: [
                  {
                    id,
                    name: null,
                    repositoryName: "categoryRepository",
                  },
                ],
              },
            ],
          },
          step: null,
          min: null,
          max: null,
        }));
      const content = parsed.catalogAll
        ? result
        : result.slice(parsed.offset, parsed.offset + parsed.limit);
      await delayByEntityCount(request, content.length, result.length);
      return HttpResponse.json({
        result: content,
        totalElements: result.length,
      });
    }

    if (bean?.functionName === "searchSKUs") {
      const productId = z
        .looseObject({
          args: z
            .array(
              z.looseObject({
                "0": z
                  .looseObject({
                    query: z
                      .looseObject({
                        "fallIntoProducts._id": z
                          .looseObject({
                            $in: z.array(z.string()).optional(),
                          })
                          .optional(),
                      })
                      .optional(),
                  })
                  .optional(),
              }),
            )
            .optional(),
        })
        .safeParse(body).data?.args?.[0]?.["0"]?.query?.["fallIntoProducts._id"]
        ?.$in?.[0];

      const playlists = z
        .looseObject({
          result: z
            .looseObject({
              data: z
                .looseObject({
                  content: z
                    .array(
                      z.looseObject({
                        id: z.string(),
                        skuIds: z.array(z.string()).default([]),
                      }),
                    )
                    .default([]),
                })
                .optional(),
            })
            .optional(),
        })
        .safeParse(await loadPlaylistsFromPublic());

      const skuIds = new Set(
        playlists.data?.result?.data?.content.find((p) => p.id === productId)
          ?.skuIds ?? [],
      );
      const cmsItems =
        (await loadCmsCatalogFromPublic()).result?.data?.content ?? [];
      const content = cmsItems
        .filter((item) => {
          const skuId = item.embeddedSku?.id;
          return skuId ? skuIds.has(skuId) : false;
        })
        .map((item) => ({
          id: item.embeddedSku?.id ?? item.id,
          name: null,
          active: true,
          searchTerms: item.searchTerms ?? "",
          text: item.searchTerms ?? item.embeddedSku?.id ?? item.id,
          translation: item.searchTerms ?? "",
          alias: "SKU",
          parentProducts: productId ? [productId] : [],
          sellerSkuIds: [item.id],
          documentURLs: [],
          imageURLs: item.imageURLs ?? [],
        }));

      await delayByEntityCount(
        request,
        content.length,
        Math.max(content.length, skuIds.size),
      );
      return HttpResponse.json({
        result: {
          pages: [],
          data: {
            content,
            totalElements: content.length,
            last: true,
            number: 0,
            size: content.length,
          },
        },
      });
    }

    const parsed = parseTracksRequestBody(body);
    const cmsPayload = await loadCmsCatalogFromPublic();
    const { content, totalElements, nextOffset } = filterAndPaginate(
      cmsPayload,
      parsed,
      favoriteIds,
    );

    await delayByEntityCount(
      request,
      content.length,
      cmsPayload.result?.data?.content.length ?? 0,
    );
    return HttpResponse.json({
      result: {
        data: {
          content,
          totalElements,
          last: nextOffset === null,
          number: parsed.catalogAll
            ? 0
            : parsed.limit > 0
              ? Math.floor(parsed.offset / parsed.limit)
              : 0,
          size: parsed.catalogAll ? totalElements : parsed.limit,
        },
      },
    } satisfies CmsSearchResultPayload);
  }),
];
