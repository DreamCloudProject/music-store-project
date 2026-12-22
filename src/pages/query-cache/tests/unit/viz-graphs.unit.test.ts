import { describe, expect, it } from "vitest";

import { cacheCells, cacheLinks } from "../../ui/cache-graph-model";
import { xorFocusMachine } from "../../ui/xstate-scenario-machines";
import { graphFromAtlasLayers, xorNodeId } from "../../ui/viz-graphs";

describe("xorNodeId", () => {
  it("отображает состояния XOR на места атласа", () => {
    expect(xorNodeId("Catalog")).toBe("screen:home");
    expect(xorNodeId("TrackList")).toBe("list");
    expect(xorNodeId("TrackById")).toBe("byid");
    expect(xorNodeId("Indexes")).toBe("indexes");
    expect(xorNodeId("TrackIds")).toBe("projection:ids");
    expect(xorNodeId("TrackListDraft")).toBe("slot:draft");
    expect(xorNodeId("Potential")).toBe("potential");
    expect(xorNodeId("FavoriteIds")).toBe("favorites");
    expect(xorNodeId("Playlist")).toBe("playlist-list");
    expect(xorNodeId("нет-такого")).toBeUndefined();
  });
});

describe("graphFromAtlasLayers", () => {
  const graph = graphFromAtlasLayers();
  const nodeIds = new Set(graph.nodes.map((node) => node.id));
  const edgeIds = new Set(graph.edges.map((edge) => edge.id));

  it("id узлов уникальны и покрывают все ячейки и спец-места", () => {
    expect(nodeIds.size).toBe(graph.nodes.length);
    for (const cell of cacheCells) {
      expect(nodeIds.has(cell.id)).toBe(true);
    }
    expect(nodeIds.has("screen:home")).toBe(true);
    expect(nodeIds.has("slot:draft")).toBe(true);
    expect(nodeIds.has("projection:ids")).toBe(true);
    for (const entity of [
      "session",
      "track",
      "playlist",
      "favorites",
      "player",
    ]) {
      expect(nodeIds.has(`entity:${entity}`)).toBe(true);
    }
  });

  it("у узлов заполнены label и parentId", () => {
    for (const node of graph.nodes) {
      expect(node.label.length).toBeGreaterThan(0);
      expect(node.parentId === null || nodeIds.has(node.parentId)).toBe(true);
    }
  });

  it("id ребер уникальны, концы — известные узлы", () => {
    expect(edgeIds.size).toBe(graph.edges.length);
    for (const edge of graph.edges) {
      expect(nodeIds.has(edge.source)).toBe(true);
      expect(nodeIds.has(edge.target)).toBe(true);
      expect(edge.label.length).toBeGreaterThan(0);
    }
  });

  it("ребра данных повторяют cacheLinks, ребра XOR — переходы машины фокуса", () => {
    const dataEdges = graph.edges.filter((edge) => !edge.id.startsWith("xor:"));
    expect(dataEdges).toHaveLength(cacheLinks.length);
    for (const link of cacheLinks) {
      const edge = dataEdges.find((row) => row.id === link.id);
      expect(edge).toBeDefined();
      expect(edge?.source).toBe(link.from);
      expect(edge?.target).toBe(link.to);
      expect(edge?.tone).toBe(link.dir);
    }

    const xorEdges = graph.edges.filter((edge) => edge.id.startsWith("xor:"));
    expect(xorEdges.length).toBeGreaterThan(0);
    for (const edge of xorEdges) {
      expect(edge.tone).toBe("focus");
      const [sourceState, event, targetState] = edge.id
        .replace(/^xor:/, "")
        .split("|");
      expect(edge.id).toBe(`xor:${sourceState}|${event}|${targetState}`);
      expect(xorNodeId(sourceState ?? "")).toBe(edge.source);
      expect(xorNodeId(targetState ?? "")).toBe(edge.target);
    }
    expect(
      xorEdges.some((edge) => edge.id === "xor:Catalog|PAGE|TrackList"),
    ).toBe(true);
  });

  it("события ребер XOR существуют в машине фокуса", () => {
    const events = new Set(
      xorFocusMachine.states.Catalog.transitions.map((t) => t.eventType),
    );
    const catalogEdges = graph.edges.filter((edge) =>
      edge.id.startsWith("xor:Catalog|"),
    );
    expect(catalogEdges.length).toBeGreaterThan(0);
    for (const edge of catalogEdges) {
      const event = edge.id.split("|")[1];
      expect(events.has(event ?? "")).toBe(true);
    }
  });
});
