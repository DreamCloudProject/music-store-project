import { describe, expect, it } from "vitest";

import type { CmsSellerSkuItem } from "../../api/tracks.types";
import { filterTracksForUi } from "../../lib/filter-tracks-for-ui";

const baseParams = {
  artists: [] as string[],
  genres: [] as string[],
  search: "",
};

const tracks: CmsSellerSkuItem[] = [
  {
    id: "t-1",
    name: "Ночной джаз",
    searchTerms: "саксофон",
    createdDate: 2020,
    embeddedSku: { id: "sku-1" },
    productsRef: [{ id: "art-1", name: "Кино" }],
    attributeValues: [
      { attributeId: "artist", value: "Кино" },
      { attributeId: "genre", value: "jazz" },
      { attributeId: "album", value: "Звезда" },
    ],
  },
  {
    id: "t-2",
    name: "Рок-н-ролл",
    lastModifiedDate: 2024,
    embeddedSku: { id: "sku-2" },
    attributeValues: [
      { attributeId: "artist", value: "Алиса" },
      { attributeId: "genre", value: "rock" },
      { attributeId: "album", value: "Энергия" },
    ],
  },
  {
    id: "t-3",
    name: "Без метаданных",
  },
];

describe("filterTracksForUi", () => {
  it("возвращает исходный список без активных фильтров", () => {
    expect(filterTracksForUi(tracks, baseParams)).toEqual(tracks);
  });

  it("фильтрует по playlistSkuIds и отбрасывает треки без embeddedSku.id", () => {
    const out = filterTracksForUi(tracks, {
      ...baseParams,
      playlistSkuIds: ["sku-1"],
    });
    expect(out.map((t) => t.id)).toEqual(["t-1"]);
  });

  it("фильтрует по исполнителям через productsRef.id и fallback на attributeValues.artist", () => {
    const out = filterTracksForUi(tracks, {
      ...baseParams,
      artists: ["art-1", "Алиса"],
    });
    expect(out.map((t) => t.id)).toEqual(["t-1", "t-2"]);
  });

  it("фильтрует по жанру", () => {
    const out = filterTracksForUi(tracks, {
      ...baseParams,
      genres: ["rock"],
    });
    expect(out.map((t) => t.id)).toEqual(["t-2"]);
  });

  it("ищет по searchTerms, name, artist и album без учёта регистра", () => {
    expect(
      filterTracksForUi(tracks, { ...baseParams, search: "САКСОФОН" }).map(
        (t) => t.id,
      ),
    ).toEqual(["t-1"]);
    expect(
      filterTracksForUi(tracks, { ...baseParams, search: "энергия" }).map(
        (t) => t.id,
      ),
    ).toEqual(["t-2"]);
  });

  it("сортирует по году (newer, older и неизвестное значение)", () => {
    expect(
      filterTracksForUi(tracks, { ...baseParams, year: "newer" }).map(
        (t) => t.id,
      ),
    ).toEqual(["t-2", "t-1", "t-3"]);
    expect(
      filterTracksForUi(tracks, { ...baseParams, year: "older" }).map(
        (t) => t.id,
      ),
    ).toEqual(["t-3", "t-1", "t-2"]);
    expect(
      filterTracksForUi(tracks, { ...baseParams, year: "unknown" }).map(
        (t) => t.id,
      ),
    ).toEqual(["t-1", "t-2", "t-3"]);
  });
});
