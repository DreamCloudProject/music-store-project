import { describe, expect, it } from "vitest";

import {
  cacheCells,
  cacheCell,
  cacheDraftExamples,
  cacheEntities,
  cacheLayers,
  cacheLinks,
  cacheNotCells,
  cacheObservers,
  cacheParamsFrom,
  cachePersistVia,
  cacheWriteWhy,
  draftExamplesOf,
  entityOf,
  exampleOfLink,
  fetchCriterion,
  fetchKindLabel,
  linksSplit,
  observersOf,
  persistAudienceLabel,
  persistCaption,
  persistCriterion,
  persistDocumentLabel,
  sameEntity,
  writeCriterion,
  writeFanoutOf,
} from "../../ui/cache-graph-model";
import type { CacheCellId } from "../../ui/cache-graph-model";

const cellIds = new Set(cacheCells.map((cell) => cell.id));

describe("cache-graph-model: инварианты данных", () => {
  it("id ячеек уникальны", () => {
    expect(cellIds.size).toBe(cacheCells.length);
  });

  it("ребра ссылаются на известные ячейки с корректным dir", () => {
    const linkIds = new Set(cacheLinks.map((link) => link.id));
    expect(linkIds.size).toBe(cacheLinks.length);
    for (const link of cacheLinks) {
      expect(cellIds.has(link.from)).toBe(true);
      expect(cellIds.has(link.to)).toBe(true);
      expect(["write", "read"]).toContain(link.dir);
      expect(link.what.length).toBeGreaterThan(0);
    }
  });

  it("observers ссылаются на известные ячейки, id уникальны", () => {
    const observerIds = new Set(cacheObservers.map((row) => row.id));
    expect(observerIds.size).toBe(cacheObservers.length);
    for (const row of cacheObservers) {
      expect(cellIds.has(row.cell)).toBe(true);
      expect(row.screen.length).toBeGreaterThan(0);
      expect(row.recipe.length).toBeGreaterThan(0);
    }
  });

  it("сущности покрывают каждую ячейку ровно один раз", () => {
    const entityCellIds = cacheEntities.flatMap((entity) => entity.cells);
    expect(entityCellIds).toHaveLength(cacheCells.length);
    expect(new Set(entityCellIds).size).toBe(cacheCells.length);
    for (const entity of cacheEntities) {
      expect(entity.title.length).toBeGreaterThan(0);
    }
  });

  it("cacheWriteWhy заполнен для каждой ячейки", () => {
    for (const cell of cacheCells) {
      expect(cacheWriteWhy[cell.id].length).toBeGreaterThan(0);
    }
  });

  it("словари подписей покрывают значения всех ячеек", () => {
    for (const cell of cacheCells) {
      expect(persistAudienceLabel[cell.audience].length).toBeGreaterThan(0);
      expect(persistDocumentLabel[cell.document].length).toBeGreaterThan(0);
      expect(fetchKindLabel[cell.fetchKind].length).toBeGreaterThan(0);
    }
  });

  it("cacheParamsFrom ссылаются на чужие ячейки", () => {
    for (const [pick, params] of Object.entries(cacheParamsFrom)) {
      expect(cellIds.has(pick as CacheCellId)).toBe(true);
      for (const param of params ?? []) {
        expect(cellIds.has(param.cell)).toBe(true);
        expect(param.cell).not.toBe(pick);
        expect(param.field.length).toBeGreaterThan(0);
      }
    }
  });

  it("cachePersistVia указывает на существующую ячейку", () => {
    for (const [pick, via] of Object.entries(cachePersistVia)) {
      expect(cellIds.has(pick as CacheCellId)).toBe(true);
      expect(cellIds.has(via)).toBe(true);
      expect(via).not.toBe(pick);
    }
  });

  it("критерии имеют проверки, ранги и предсказания", () => {
    for (const criterion of [
      persistCriterion,
      fetchCriterion,
      writeCriterion,
    ]) {
      expect(criterion.checks.length).toBeGreaterThan(0);
      expect(criterion.ranks.length).toBeGreaterThan(0);
      expect(criterion.predict.length).toBeGreaterThan(0);
    }
  });

  it("слои и «не ячейки» заполнены", () => {
    expect(cacheLayers.length).toBeGreaterThan(0);
    expect(cacheNotCells.length).toBeGreaterThan(0);
  });
});

describe("cache-graph-model: хелперы", () => {
  it("cacheCell находит ячейку", () => {
    expect(cacheCell("list")?.short).toBe("TrackList");
    expect(cacheCell("player")?.layer).toBe("ui");
  });

  it("persistCaption различает нет / да / да · пустые params", () => {
    const list = cacheCells.find((cell) => cell.id === "list")!;
    const byid = cacheCells.find((cell) => cell.id === "byid")!;
    const favorites = cacheCells.find((cell) => cell.id === "favorites")!;
    expect(persistCaption(list)).toBe("да · пустые params");
    expect(persistCaption(byid)).toBe("да");
    expect(persistCaption(favorites)).toBe("нет");
  });

  it("observersOf возвращает observer ячейки и пусто для остальных", () => {
    const listObservers = observersOf("list");
    expect(listObservers).toHaveLength(1);
    expect(listObservers[0]?.id).toBe("obs-list");
    expect(observersOf("byid")).toEqual([]);
  });

  it("writeFanoutOf собирает уникальные цели записей", () => {
    expect(writeFanoutOf("list")).toEqual([
      "byid",
      "indexes",
      "potential",
      "filter-artists-pot",
      "filter-genres-pot",
    ]);
    expect(writeFanoutOf("session")).toEqual(["favorites"]);
    expect(writeFanoutOf("byid")).toEqual([
      "filter-artists-pot",
      "filter-genres-pot",
    ]);
    expect(writeFanoutOf("player")).toEqual([]);
  });

  it("entityOf и sameEntity работают по сущностям", () => {
    expect(entityOf("list")?.id).toBe("track");
    expect(entityOf("playlist-list")?.id).toBe("playlist");
    expect(sameEntity("list", "byid")).toBe(true);
    expect(sameEntity("potential", "indexes")).toBe(true);
    expect(sameEntity("list", "playlist-list")).toBe(false);
    expect(sameEntity("favorites", "my")).toBe(true);
  });

  it("linksSplit у list раскладывает ребра по корзинам", () => {
    const split = linksSplit("list");
    expect(split.fill.intra).toHaveLength(0);
    expect(split.fill.cross).toHaveLength(0);
    expect(split.peek.intra.map((link) => link.id)).toEqual([
      "indexes-list-draft",
      "byid-list-draft",
    ]);
    expect(split.peek.cross).toHaveLength(0);
    expect(split.fanout.intra.map((link) => link.id)).toEqual([
      "list-byid-body",
      "list-indexes-post",
      "list-potential-tail",
      "list-potential-sync",
    ]);
    expect(split.fanout.cross.map((link) => link.id)).toEqual([
      "list-art-pot",
      "list-gen-pot",
    ]);
    expect(split.peeked.intra).toHaveLength(0);
    expect(split.peeked.cross).toHaveLength(0);
  });

  it("linksSplit для каждой ячейки — разбиение всех касающихся ребер", () => {
    for (const cell of cacheCells) {
      const split = linksSplit(cell.id);
      const bucketIds = [
        ...split.fill.intra,
        ...split.fill.cross,
        ...split.peek.intra,
        ...split.peek.cross,
        ...split.fanout.intra,
        ...split.fanout.cross,
        ...split.peeked.intra,
        ...split.peeked.cross,
      ].map((link) => link.id);
      const touching = cacheLinks
        .filter((link) => link.from === cell.id || link.to === cell.id)
        .map((link) => link.id);
      expect(new Set(bucketIds)).toEqual(new Set(touching));
      expect(bucketIds).toHaveLength(touching.length);

      for (const link of [
        ...split.fill.cross,
        ...split.peek.cross,
        ...split.fanout.cross,
        ...split.peeked.cross,
      ]) {
        const other = (
          link.from === cell.id ? link.to : link.from
        ) as CacheCellId;
        expect(sameEntity(cell.id, other)).toBe(false);
      }
      for (const link of [
        ...split.fill.intra,
        ...split.peek.intra,
        ...split.fanout.intra,
        ...split.peeked.intra,
      ]) {
        const other = (
          link.from === cell.id ? link.to : link.from
        ) as CacheCellId;
        expect(sameEntity(cell.id, other)).toBe(true);
      }
    }
  });

  it("re-export черновиков работает", () => {
    expect(cacheDraftExamples.length).toBeGreaterThan(0);
    expect(exampleOfLink("list-byid-body")?.id).toBe("list-byid-body");
    expect(exampleOfLink("нет-такого")).toBeUndefined();
    expect(draftExamplesOf("list")).toHaveLength(4);
    expect(draftExamplesOf("player")).toEqual([]);
  });
});
