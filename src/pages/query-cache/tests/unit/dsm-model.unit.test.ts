import { describe, expect, it } from "vitest";

import {
  atomEdgeIds,
  atomPlaceIds,
  bagExceptions,
  bagKindEdges,
  bagMembers,
  bagOf,
  bagOpMark,
  bagPlaceMembers,
  bags,
  clusterBlocks,
  clusters,
  configEdgeIds,
  configPlaceIds,
  configs,
  configsUsingBag,
  configsUsingEdge,
  configsUsingPlace,
  edges,
  edgesInCell,
  edgesTouching,
  places,
  reverseCell,
} from "../../ui/dsm-model";

const placeIds = new Set<string>(places.map((place) => place.id));
const edgeIds = new Set<string>(edges.map((edge) => edge.id));

describe("dsm-model: инварианты данных", () => {
  it("id мест, ребер, мешков и config уникальны", () => {
    expect(placeIds.size).toBe(places.length);
    expect(edgeIds.size).toBe(edges.length);
    expect(new Set(bags.map((bag) => bag.id)).size).toBe(bags.length);
    expect(new Set(configs.map((config) => config.id)).size).toBe(
      configs.length,
    );
  });

  it("ребра ссылаются только на известные места", () => {
    for (const edge of edges) {
      expect(placeIds.has(edge.src)).toBe(true);
      expect(placeIds.has(edge.dst)).toBe(true);
      expect(edgeIds.has(edge.id)).toBe(true);
    }
  });

  it("члены и порты мешков — известные места, у каждого мешка есть ребра", () => {
    for (const bag of bags) {
      if ("src" in bag) expect(placeIds.has(bag.src)).toBe(true);
      if ("dst" in bag) expect(placeIds.has(bag.dst)).toBe(true);
      for (const place of bagPlaceMembers(bag)) {
        expect(placeIds.has(place)).toBe(true);
      }
      const kindEdges = bagKindEdges(bag);
      expect(kindEdges.length).toBeGreaterThan(0);
      for (const id of kindEdges) {
        expect(edgeIds.has(id)).toBe(true);
      }
    }
  });

  it("у каждого config шаги разрешаются в места, мешки или ребра", () => {
    for (const config of configs) {
      for (const step of config.steps) {
        const inner = "inner" in step ? step.inner : [];
        expect(atomPlaceIds(step.atom, inner).length).toBeGreaterThan(0);
        if (placeIds.has(step.atom)) {
          expect(atomPlaceIds(step.atom)).toEqual([step.atom]);
          continue;
        }
        if (edgeIds.has(step.atom)) {
          expect(atomEdgeIds(step.atom)).toEqual([step.atom]);
          continue;
        }
        expect(bagOf(step.atom)).toBeDefined();
        expect(atomEdgeIds(step.atom, inner).length).toBeGreaterThan(0);
      }
      expect(configEdgeIds(config.id).size).toBeGreaterThan(0);
      expect(configPlaceIds(config.id).size).toBeGreaterThan(0);
    }
  });

  it("clusterBlocks покрывает все места всеми кластерами", () => {
    const blocks = clusterBlocks();
    expect(blocks.map((block) => block.id)).toEqual(
      clusters.map((cluster) => cluster.id),
    );
    const covered = blocks.flatMap((block) =>
      block.places.map((place) => place.id),
    );
    expect(covered).toHaveLength(places.length);
    expect(new Set(covered).size).toBe(places.length);
  });

  it("bagExceptions — непустой список строк", () => {
    expect(bagExceptions.length).toBeGreaterThan(0);
    for (const note of bagExceptions) {
      expect(typeof note).toBe("string");
      expect(note.length).toBeGreaterThan(0);
    }
  });
});

describe("dsm-model: хелперы", () => {
  it("bagOf находит мешок, неизвестный id — undefined", () => {
    expect(bagOf("bag-ingest")?.id).toBe("bag-ingest");
    expect(bagOf("нет-такого")).toBeUndefined();
  });

  it("edgesInCell фильтрует клетку, reverseCell меняет направление", () => {
    expect(edgesInCell("track_byid", "by_sku").map((edge) => edge.id)).toEqual([
      "e-ingest-sku",
    ]);
    expect(edgesInCell("by_sku", "track_byid")).toEqual([]);
    expect(reverseCell("a", "b")).toEqual({ src: "b", dst: "a" });
  });

  it("bagOpMark: cap → ∩, cup → ∪", () => {
    const cap = bags.find((bag) => bag.op === "cap");
    const cup = bags.find((bag) => bag.op === "cup");
    expect(cap).toBeDefined();
    expect(cup).toBeDefined();
    expect(bagOpMark(cap!)).toBe("∩");
    expect(bagOpMark(cup!)).toBe("∪");
  });

  it("bagKindEdges возвращает точные наборы ребер каждого мешка", () => {
    expect(bagKindEdges(bagOf("bag-ingest")!).sort()).toEqual(
      ["e-ingest-sku", "e-ingest-artist", "e-ingest-genre"].sort(),
    );
    expect(bagKindEdges(bagOf("bag-facet-and")!).sort()).toEqual(
      ["e-idx-artist", "e-idx-genre"].sort(),
    );
    expect(bagKindEdges(bagOf("bag-facet-or")!)).toEqual(["e-idx-artist"]);
    expect(bagKindEdges(bagOf("bag-sku-slots")!).sort()).toEqual(
      ["e-sku-order", "e-idx-sku"].sort(),
    );
    expect(bagKindEdges(bagOf("bag-hydrate")!).sort()).toEqual(
      ["e-k-draft", "e-byid-draft"].sort(),
    );
    expect(bagKindEdges(bagOf("bag-fav-units")!)).toEqual(["e-fav-peek"]);
    expect(bagKindEdges(bagOf("bag-my")!).sort()).toEqual(
      ["e-my-from-fav", "e-byid-my"].sort(),
    );
  });

  it("bagMembers подменяет член вложенным мешком с тем же dst", () => {
    const bag = bagOf("bag-hydrate")!;
    expect(bagMembers(bag)).toEqual([
      { t: "place", id: "seller_ids" },
      { t: "place", id: "track_byid" },
    ]);
    expect(bagMembers(bag, ["bag-facet-and"])).toEqual([
      { t: "bag", id: "bag-facet-and" },
      { t: "place", id: "track_byid" },
    ]);
  });

  it("atomEdgeIds объединяет свои и вложенные ребра", () => {
    expect(atomEdgeIds("e-list-upsert")).toEqual(["e-list-upsert"]);
    expect(atomEdgeIds("bag-ingest").sort()).toEqual(
      ["e-ingest-sku", "e-ingest-artist", "e-ingest-genre"].sort(),
    );
    expect(atomEdgeIds("bag-hydrate", ["bag-facet-and"]).sort()).toEqual(
      ["e-k-draft", "e-byid-draft", "e-idx-artist", "e-idx-genre"].sort(),
    );
    expect(atomEdgeIds("нет-такого")).toEqual([]);
  });

  it("atomPlaceIds собирает порты, членов и вложенные места", () => {
    expect(atomPlaceIds("track_byid")).toEqual(["track_byid"]);
    expect(atomPlaceIds("e-list-upsert")).toEqual(["list_canon", "track_byid"]);
    expect(atomPlaceIds("bag-hydrate", ["bag-facet-and"]).sort()).toEqual(
      [
        "list_draft",
        "seller_ids",
        "track_byid",
        "by_artist",
        "by_genre",
      ].sort(),
    );
    expect(atomPlaceIds("нет-такого")).toEqual([]);
  });

  it("edgesTouching возвращает все входящие и исходящие ребра места", () => {
    const touching = edgesTouching("track_byid");
    const expected = edges.filter(
      (edge) => edge.src === "track_byid" || edge.dst === "track_byid",
    );
    expect(new Set(touching.map((edge) => edge.id))).toEqual(
      new Set(expected.map((edge) => edge.id)),
    );
    expect(touching).toHaveLength(expected.length);
  });

  it("configEdgeIds у home — канон, мешок ingest и хвост", () => {
    expect([...configEdgeIds("home")].sort()).toEqual(
      [
        "e-list-upsert",
        "e-ingest-sku",
        "e-ingest-artist",
        "e-ingest-genre",
        "e-list-page",
      ].sort(),
    );
  });

  it("configPlaceIds у home — источник, члены мешка и хвост", () => {
    expect([...configPlaceIds("home")].sort()).toEqual(
      [
        "list_canon",
        "track_byid",
        "by_sku",
        "by_artist",
        "by_genre",
        "list_potential",
      ].sort(),
    );
  });

  it("configsUsingEdge находит config по ребру", () => {
    expect(
      configsUsingEdge("e-list-upsert").map((config) => config.id),
    ).toEqual(["home", "pl-home"]);
    expect(configsUsingEdge("нет-такого")).toEqual([]);
  });

  it("configsUsingPlace находит config по месту", () => {
    const users = configsUsingPlace("track_byid").map((config) => config.id);
    expect(users).toContain("home");
    expect(users).toContain("fav");
    expect(configsUsingPlace("player_queue")).toEqual([]);
  });

  it("configsUsingBag находит config по мешку", () => {
    expect(configsUsingBag("bag-ingest").map((config) => config.id)).toEqual([
      "home",
      "pl-home",
    ]);
    expect(
      configsUsingBag("bag-hydrate")
        .map((config) => config.id)
        .sort(),
    ).toEqual(["filter-and", "filter-or", "pl-home", "pl-deep", "year"].sort());
    expect(configsUsingBag("нет-такого")).toEqual([]);
  });
});
