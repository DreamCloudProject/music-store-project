import type { StateNode } from "xstate";

import {
  cacheCell,
  cacheEntities,
  cacheLinks,
  type CacheCellId,
} from "../ui/cache-graph-model";
import type { VizGraph } from "../ui/viz-elk-chart";
import { xorFocusMachine } from "../ui/xstate-scenario-machines";

const xorPlace: Record<string, string> = {
  Catalog: "screen:home",
  TrackList: "list",
  TrackById: "byid",
  Indexes: "indexes",
  TrackIds: "projection:ids",
  TrackListDraft: "slot:draft",
  Potential: "potential",
  FavoriteIds: "favorites",
  Playlist: "playlist-list",
};

export function xorNodeId(stateKey: string) {
  return xorPlace[stateKey];
}

export function graphFromAtlasLayers(): VizGraph {
  const nodes: VizGraph["nodes"][number][] = [];
  for (const entity of cacheEntities) {
    nodes.push({
      id: `entity:${entity.id}`,
      label: entity.title,
      parentId: null,
      frame: "dashed",
    });
    for (const cell of entity.cells as readonly CacheCellId[]) {
      nodes.push({
        id: cell,
        label: cacheCell(cell)?.short ?? cell,
        parentId: `entity:${entity.id}`,
        kind: "cell",
      });
    }
  }
  nodes.push(
    {
      id: "screen:home",
      label: "Главная",
      parentId: "entity:session",
      kind: "screen",
      initial: true,
    },
    {
      id: "slot:draft",
      label: "TrackList · draft",
      parentId: "entity:track",
      kind: "slot",
    },
    {
      id: "projection:ids",
      label: "TrackIds",
      parentId: "entity:track",
      kind: "projection",
    },
  );
  const edges: VizGraph["edges"][number][] = cacheLinks.map((link) => ({
    id: link.id,
    source: link.from,
    target: link.to,
    label: `${link.dir === "write" ? "пишет" : "читает"} · ${link.rank}`,
    tone: link.dir,
  }));
  function visit(node: StateNode) {
    const source = xorPlace[node.key];
    if (source) {
      for (const transition of node.transitions) {
        const event = transition.eventType;
        if (!event || event === "*" || event.startsWith("xstate.")) continue;
        for (const target of transition.target ?? []) {
          const dest = xorPlace[target.key];
          if (!dest) continue;
          edges.push({
            id: `xor:${node.key}|${event}|${target.key}`,
            source,
            target: dest,
            label: event,
            tone: "focus",
          });
        }
      }
    }
    for (const child of Object.values(node.states)) visit(child);
  }
  visit(xorFocusMachine);
  return { rootLabel: "кеш", pack: "cluster", nodes, edges };
}
