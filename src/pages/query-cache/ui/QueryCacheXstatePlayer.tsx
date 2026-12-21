import { useMemo } from "react";
import { useMachine } from "@xstate/react";

import {
  cacheLinks,
  entityOf,
  type CacheCellId,
} from "../ui/cache-graph-model";
import { VizElkChart } from "../ui/viz-elk-chart";
import { graphFromAtlasLayers, xorNodeId } from "../ui/viz-graphs";
import {
  parallelEntitiesMachine,
  xorFocusMachine,
} from "../ui/xstate-scenario-machines";

function occupancy(par: { matches: (path: string) => boolean }) {
  return {
    list: par.matches("list.draft")
      ? "draft"
      : par.matches("list.canon")
        ? "canon"
        : "empty",
    byid: par.matches("byId.units") ? "units" : "empty",
    indexes: par.matches("indexes.posting") ? "posting" : "empty",
    potential: par.matches("potential.tail") ? "tail" : "empty",
    session: par.matches("nav.my")
      ? "мои"
      : par.matches("nav.playlist")
        ? "плейлист"
        : "главная",
    "screen:home": par.matches("nav.my")
      ? "мои"
      : par.matches("nav.playlist")
        ? "плейлист"
        : "главная",
    "playlist-list": par.matches("nav.playlist") ? "экран" : "",
    favorites: par.matches("nav.my") ? "экран" : "",
    "slot:draft": par.matches("list.draft") ? "слот" : "",
    "projection:ids": par.matches("indexes.posting") ? "в posting" : "",
  };
}

function liveNote(
  par: { matches: (path: string) => boolean },
  xor: { matches: (path: string) => boolean },
) {
  if (xor.matches("TrackById") && par.matches("list.canon")) {
    return "XOR: токен в TrackById, TrackList «выключен». Занятость: list всё ещё canon — ложь фокуса.";
  }
  if (xor.matches("FavoriteIds") && par.matches("list.canon")) {
    return "XOR экрана честный (мои). Кеш: list/byId/indexes не пусты — навигация не выключает места.";
  }
  if (xor.matches("TrackListDraft")) {
    return "фокус на слоте draft. В RQ это placeholderData того же TrackList, не соседний ключ.";
  }
  if (
    par.matches("list.canon") &&
    par.matches("byId.units") &&
    par.matches("indexes.posting")
  ) {
    return "занятость: PAGE сразу в трёх клетках — fan-out rememberTrack, не переход list→byId.";
  }
  if (par.matches("nav.my") && par.matches("list.canon")) {
    return "экран XOR = мои, метка list всё ещё canon.";
  }
  return "голубое — путь пишет/читает от токена атласа. оранжевое — событие XOR с текущего фокуса. метка — занятость параллели.";
}

export function QueryCacheXstatePlayer({
  cell,
  link,
  center,
  onPickNode,
  onPickLink,
}: {
  cell: CacheCellId;
  link?: string;
  center: { kind: "node" | "edge"; id: string };
  onPickNode: (id: string) => void;
  onPickLink: (id: string) => void;
}) {
  const graph = useMemo(() => graphFromAtlasLayers(), []);
  const [par, sendPar] = useMachine(parallelEntitiesMachine);
  const [xor, sendXor] = useMachine(xorFocusMachine);
  const cacheLink = cacheLinks.find((row) => row.id === link);
  const entityBox = entityOf(cell);
  const cursor =
    center.kind === "node" && !center.id.startsWith("entity:")
      ? center.id
      : cell;
  const here = graph.nodes.find((node) => node.id === cursor)?.label;
  const xorKey = (xor.toStrings()[0] ?? "").split(".").at(-1) ?? "";
  const focusId = xorNodeId(xorKey);
  const badges = occupancy(par);
  const xorEvents = new Set(
    xor.nextEvents.filter((event) => event && !event.startsWith("xstate.")),
  );
  const enabledEdgeIds = new Set(
    graph.edges
      .filter((edge) => {
        if (edge.tone === "focus") {
          return edge.source === focusId && xorEvents.has(edge.label);
        }
        return edge.source === cursor || edge.target === cursor;
      })
      .map((edge) => edge.id),
  );

  return (
    <section className="mb-8 border border-[#333] bg-[#161616]">
      <div className="border-b border-[#333] px-3 py-2">
        <h2 className="text-[11px] font-semibold tracking-[0.12em] text-[#737373] uppercase">
          XState 4 · диаграмма
        </h2>
        <p className="mt-1 max-w-4xl text-[12px] leading-5 text-[#a3a3a3]">
          Каркас — атлас ячеек. Между теми же местами два слоя рёбер:
          пишет/читает (данные) и оранжевые события XOR (фокус). Метка на клетке
          — занятость параллели, места сосуществуют. Главная / draft / TrackIds
          — экран, слот и проекция, не queryKey. Колесо — pan, Ctrl+колесо —
          zoom. Выделение общее с атласом ниже.
        </p>
        <p className="mt-1.5 font-mono text-[10px] leading-4 text-[#737373]">
          голубой pill — данные · оранжевый пунктир — XOR · метка canon/units —
          параллель
        </p>
      </div>
      <div className="px-3 py-3">
        <VizElkChart
          graph={graph}
          activeIds={
            new Set([
              cell,
              cursor,
              ...(entityBox ? [`entity:${entityBox.id}`] : []),
              ...(center.kind === "node" ? [center.id] : []),
            ])
          }
          focusIds={new Set(focusId ? [focusId] : [])}
          badges={badges}
          enabledEdgeIds={enabledEdgeIds}
          pickEdgeId={link}
          center={center}
          onNode={onPickNode}
          onEdge={(edgeId) => {
            if (!enabledEdgeIds.has(edgeId)) return;
            const edge = graph.edges.find((row) => row.id === edgeId);
            if (!edge) return;
            onPickLink(edgeId);
            if (edge.tone === "focus") {
              sendXor({ type: edge.label });
              sendPar({ type: edge.label });
            }
          }}
        />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <p className="font-mono text-[10px] leading-4 text-[#8eb4c9]">
            {cacheLink
              ? `${cacheLink.dir === "write" ? "пишет →" : "читает ←"} · ${cacheLink.rank} · ${cacheLink.what}`
              : link?.startsWith("xor:")
                ? `XOR ${graph.edges.find((row) => row.id === link)?.label} · фокус ${xor.toStrings().join(" · ")}`
                : here
                  ? `токен · ${here}. голубые — пишет/читает, оранжевые — XOR.`
                  : liveNote(par, xor)}
          </p>
          <button
            type="button"
            onClick={() => sendPar({ type: "RESET" })}
            className="border border-[#444] px-1.5 py-0.5 font-mono text-[10px] text-[#d4d4d4] hover:border-[#666]"
          >
            RESET занятости
          </button>
        </div>
        <p className="mt-1 font-mono text-[9px] leading-4 text-[#737373]">
          занятость: {par.toStrings().join(" · ")}
        </p>
        <p className="mt-0.5 font-mono text-[9px] leading-4 text-[#737373]">
          XOR фокус: {xor.toStrings().join(" · ")}
        </p>
      </div>
    </section>
  );
}
