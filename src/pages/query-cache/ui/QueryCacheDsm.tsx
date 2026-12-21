// @remarks Временная история /query-cache: сырая, скоро переедет в Storybook.
// Вне scope дизайн-системы и coverage — см. ./index.ts.
import { useEffect, useMemo, useRef, useState } from "react";

import { cn } from "@/shared/lib";

import {
  bagExceptions,
  bagKindEdges,
  bagMembers,
  bagOf,
  bagOpMark,
  bagPlaceMembers,
  clusterBlocks,
  configEdgeIds,
  configs,
  configsUsingBag,
  configsUsingEdge,
  configsUsingPlace,
  edges,
  edgesInCell,
  edgesTouching,
  places,
  type Bag,
  type ConfigId,
  type EdgeKind,
} from "..";
import { OperationInformer } from "../ui/OperationInformer";
import { operationExampleOf } from "../ui/operation-examples";

type Pick =
  | { kind: "place"; id: string }
  | { kind: "edge"; id: string }
  | { kind: "bag"; id: string }
  | { kind: "cell"; src: string; dst: string };

const kindMark: Record<EdgeKind, string> = {
  upsert: "upsert",
  ingest: "ingest",
  peek: "peek",
  prefetch: "prefetch",
  params: "params",
  "next-page": "next-page",
  placeholder: "placeholder",
  session: "session",
};

function isFold(edge: RailEdge | (typeof edges)[number] | undefined) {
  return Boolean(edge && "fold" in edge && edge.fold);
}

function kindClass(kind: EdgeKind, inTopo: 0 | 1, on: boolean) {
  return cn(
    "block max-w-full truncate border px-0.5 py-px font-mono text-[9px] leading-3",
    inTopo === 0 ? "border-dashed" : "border-solid",
    on ? "border-[#ededed] text-[#ededed]" : "border-[#444] text-[#a3a3a3]",
    kind === "prefetch" && (on ? "text-[#c4b5fd]" : "text-[#7c6bb0]"),
    kind === "peek" && (on ? "text-[#7dd3fc]" : "text-[#4a8eab]"),
    kind === "params" && "text-[#f59e0b]",
    kind === "next-page" && "text-[#a3a3a3]",
    kind === "placeholder" && (on ? "text-[#86efac]" : "text-[#4ade80]"),
  );
}

function atomEdgesOf(bagId: string) {
  const bag = bagOf(bagId);
  return bag ? bagKindEdges(bag) : [];
}

function edgeOn(pick: Pick | null, edgeId: string) {
  if (pick?.kind === "edge") {
    return pick.id === edgeId;
  }
  if (pick?.kind === "cell") {
    return edgesInCell(pick.src, pick.dst).some((edge) => edge.id === edgeId);
  }
  if (pick?.kind === "bag") {
    return atomEdgesOf(pick.id).includes(edgeId);
  }
  if (pick?.kind === "place") {
    return edges.some(
      (edge) =>
        edge.id === edgeId && (edge.src === pick.id || edge.dst === pick.id),
    );
  }
  return false;
}

function placeOn(pick: Pick | null, placeId: string) {
  if (pick?.kind === "place") {
    return pick.id === placeId;
  }
  if (pick?.kind === "cell") {
    return pick.src === placeId || pick.dst === placeId;
  }
  if (pick?.kind === "bag") {
    const bag = bagOf(pick.id);
    if (!bag) {
      return false;
    }
    return (
      bagPlaceMembers(bag).some((id) => id === placeId) ||
      ("dst" in bag && bag.dst === placeId) ||
      ("src" in bag && bag.src === placeId)
    );
  }
  if (pick?.kind === "edge") {
    const edge = edges.find((row) => row.id === pick.id);
    return edge?.src === placeId || edge?.dst === placeId;
  }
  return false;
}

function bagOn(pick: Pick | null, bagId: string) {
  return pick?.kind === "bag" && pick.id === bagId;
}

function cellState(src: string, dst: string, pick: Pick | null) {
  const selected =
    pick?.kind === "cell" && pick.src === src && pick.dst === dst;
  const reverse =
    (pick?.kind === "cell" &&
      pick.src === dst &&
      pick.dst === src &&
      src !== dst) ||
    (pick?.kind === "edge" &&
      ((edge) =>
        Boolean(edge && edge.src === dst && edge.dst === src && src !== dst))(
        edges.find((row) => row.id === pick.id),
      ));
  const fromEdge =
    pick?.kind === "edge" &&
    edgesInCell(src, dst).some((edge) => edge.id === pick.id);
  const fromPlace =
    pick?.kind === "place" && (src === pick.id || dst === pick.id);
  return {
    selected,
    reverse,
    lit: selected || fromEdge || fromPlace,
  };
}

export function QueryCacheDsm() {
  const [pick, setPick] = useState<Pick | null>(null);
  const [railId, setRailId] = useState<ConfigId>("home");
  const railScroll = useRef<HTMLDivElement>(null);
  const shownConfig = configs.find((row) => row.id === railId) ?? configs[0];
  const blocks = clusterBlocks();

  useEffect(() => {
    railScroll.current?.scrollTo({ left: 0 });
  }, [railId]);

  const dossier = useMemo(() => {
    if (pick?.kind === "edge") {
      return edges.find((edge) => edge.id === pick.id) ?? null;
    }
    if (pick?.kind === "cell") {
      return edgesInCell(pick.src, pick.dst)[0] ?? null;
    }
    return null;
  }, [pick]);
  const dossierBag = pick?.kind === "bag" ? (bagOf(pick.id) ?? null) : null;
  const dossierOp = dossier ? operationExampleOf(dossier.kind) : undefined;

  const linkedConfigs = useMemo(() => {
    if (pick?.kind === "edge") {
      return configsUsingEdge(pick.id);
    }
    if (pick?.kind === "cell") {
      const ids = edgesInCell(pick.src, pick.dst).map((edge) => edge.id);
      return configs.filter((config) =>
        ids.some((id) => configEdgeIds(config.id).has(id)),
      );
    }
    if (pick?.kind === "place") {
      return configsUsingPlace(pick.id);
    }
    if (pick?.kind === "bag") {
      return configsUsingBag(pick.id);
    }
    return [];
  }, [pick]);

  return (
    <div className="mb-8 border border-[#333] bg-[#161616]">
      <p className="border-b border-[#333] px-3 py-2 text-[12px] leading-5 text-[#a3a3a3]">
        Кластеры — группы мест, не четвёртое место. formula — computed, source —
        reactive. Буллет{" "}
        <strong className="font-medium text-[#ededed]">∪</strong>/{" "}
        <strong className="font-medium text-[#ededed]">∩</strong> — мешок
        (антицепь): на вилке, если out, на сходе, если in. Не Sequence и не «все
        боксы параллельны». Вложенный знак — кадр: внутренний мешок раньше
        внешнего. kind на ребре с той же стороны. Порядок — на сущности{" "}
        <code className="text-[#7dd3fc]">seq</code> / slice. XOR — Choice без
        схода. Пунктир — <code className="text-[#7dd3fc]">in_topo=0</code>.
      </p>
      <Dossier
        pick={pick}
        dossier={dossier}
        bag={dossierBag}
        operation={dossierOp}
      />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1680px] border-collapse text-center font-mono text-[10px]">
          <thead>
            <tr>
              <th
                rowSpan={2}
                colSpan={2}
                className="sticky left-0 z-20 border border-[#333] bg-[#1f1f1f] px-1 py-1 text-[#737373]"
              >
                src\dst
              </th>
              {blocks.map((block) => (
                <th
                  key={block.id}
                  colSpan={block.places.length}
                  className="border border-[#333] bg-[#252525] px-1 py-1 font-sans text-[10px] font-semibold tracking-wide text-[#7dd3fc] uppercase"
                >
                  {block.title}
                </th>
              ))}
            </tr>
            <tr>
              {places.map((place) => (
                <th
                  key={place.id}
                  className="border border-[#333] bg-[#1f1f1f] px-1 py-1"
                >
                  <button
                    type="button"
                    className={cn(
                      "w-full px-0.5",
                      placeOn(pick, place.id)
                        ? "text-[#ededed]"
                        : "text-[#737373]",
                    )}
                    onClick={() => setPick({ kind: "place", id: place.id })}
                  >
                    {place.short}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {blocks.flatMap((block) =>
              block.places.map((row, index) => (
                <tr key={row.id}>
                  {index === 0 ? (
                    <th
                      rowSpan={block.places.length}
                      className="sticky left-0 z-20 w-8 border border-[#333] bg-[#252525] px-1 py-1 font-sans text-[10px] font-semibold tracking-wide text-[#7dd3fc] uppercase"
                      style={{
                        writingMode: "vertical-rl",
                        transform: "rotate(180deg)",
                      }}
                    >
                      {block.title}
                    </th>
                  ) : null}
                  <th className="sticky left-8 z-10 border border-[#333] bg-[#1f1f1f] px-1 py-1 text-left">
                    <button
                      type="button"
                      className={cn(
                        "w-full text-left",
                        placeOn(pick, row.id)
                          ? "text-[#ededed]"
                          : "text-[#737373]",
                      )}
                      onClick={() => setPick({ kind: "place", id: row.id })}
                    >
                      {row.short}
                    </button>
                  </th>
                  {places.map((col) => {
                    const cell = edgesInCell(row.id, col.id);
                    const { selected, reverse, lit } = cellState(
                      row.id,
                      col.id,
                      pick,
                    );
                    return (
                      <td
                        key={col.id}
                        className={cn(
                          "border px-0.5 py-0.5 align-top",
                          selected
                            ? "border-[#ededed] bg-[#2a2a2a]"
                            : reverse
                              ? "border-[#7dd3fc] bg-[#1a242c]"
                              : lit
                                ? "border-[#555] bg-[#1f1f1f]"
                                : "border-[#333] bg-[#161616]",
                        )}
                      >
                        {cell.length === 0 ? (
                          <button
                            type="button"
                            className="block h-7 w-full"
                            aria-label={`${row.short} → ${col.short} пусто`}
                            onClick={() =>
                              setPick({
                                kind: "cell",
                                src: row.id,
                                dst: col.id,
                              })
                            }
                          />
                        ) : (
                          <div className="flex flex-col gap-0.5">
                            {cell.map((edge) => (
                              <button
                                key={edge.id}
                                type="button"
                                title={`${edge.id} · ${edge.note}`}
                                className={kindClass(
                                  edge.kind,
                                  edge.inTopo,
                                  edgeOn(pick, edge.id),
                                )}
                                onClick={() =>
                                  setPick({ kind: "edge", id: edge.id })
                                }
                              >
                                {kindMark[edge.kind]}
                                {isFold(edge) ? "↻" : ""}
                              </button>
                            ))}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              )),
            )}
          </tbody>
        </table>
      </div>
      <div className="border-t border-[#333] px-3 py-3">
        <p className="mb-2 font-mono text-[10px] uppercase tracking-wide text-[#737373]">
          config · рельса
        </p>
        <div className="mb-3 flex flex-wrap gap-1">
          {configs.map((config) => {
            const on = shownConfig.id === config.id;
            const related = linkedConfigs.some((row) => row.id === config.id);
            return (
              <button
                key={config.id}
                type="button"
                className={cn(
                  "border px-2 py-1 font-mono text-[11px]",
                  on
                    ? "border-[#7dd3fc] text-[#7dd3fc]"
                    : related
                      ? "border-[#555] text-[#ededed]"
                      : "border-[#333] text-[#a3a3a3]",
                )}
                onClick={() => setRailId(config.id)}
              >
                {config.title}
              </button>
            );
          })}
        </div>
        <div
          ref={railScroll}
          role="group"
          aria-label="рельса config"
          className="overflow-x-auto rounded-md border border-[#2a2a2a] bg-[#111] px-4 py-5"
        >
          <div className="w-max min-w-full">
            <ConfigRail
              configId={shownConfig.id}
              pick={pick}
              onEdge={(id) => setPick({ kind: "edge", id })}
              onPlace={(id) => setPick({ kind: "place", id })}
              onBag={(id) => setPick({ kind: "bag", id })}
            />
          </div>
        </div>
        <p className="mt-2 text-[11px] leading-4 text-[#737373]">
          {shownConfig.note}
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-4 text-[11px] leading-4 text-[#737373]">
          {bagExceptions.map((row) => (
            <li key={row}>{row}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Dossier({
  pick,
  dossier,
  bag,
  operation,
}: {
  pick: Pick | null;
  dossier: (typeof edges)[number] | null;
  bag: Bag | null;
  operation?: ReturnType<typeof operationExampleOf>;
}) {
  const place =
    pick?.kind === "place"
      ? places.find((row) => row.id === pick.id)
      : undefined;
  const cluster = place
    ? clusterBlocks().find((block) => block.id === place.cluster)
    : undefined;
  const touch = place ? edgesTouching(place.id) : [];
  return (
    <div className="border-b border-[#333] bg-[#1a1a1a] px-3 py-2">
      <p className="mb-1 font-mono text-[10px] uppercase tracking-wide text-[#737373]">
        досье · операция
      </p>
      {operation ? <OperationInformer example={operation} /> : null}
      {dossier ? (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] leading-5 text-[#d4d4d4]">
          <li className="font-mono text-[#7dd3fc]">
            {dossier.id}
            <span className="text-[#737373]"> · {dossier.kind}</span>
            {dossier.inTopo === 0 ? (
              <span className="text-[#7dd3fc]"> · ╌</span>
            ) : (
              <span className="text-[#a3a3a3]"> · →</span>
            )}
          </li>
          <li>
            {places.find((row) => row.id === dossier.src)?.label}
            <span className="text-[#737373]"> → </span>
            {places.find((row) => row.id === dossier.dst)?.label}
          </li>
          <li>{dossier.note}</li>
          {isFold(dossier) ? (
            <li className="text-[#7dd3fc]">
              fold ∪ по списку ключей · n любой · род peek
            </li>
          ) : null}
          {pick?.kind === "edge" && dossier.src !== dossier.dst ? (
            <li className="text-[#7dd3fc]">
              обратная: {places.find((row) => row.id === dossier.dst)?.short} →{" "}
              {places.find((row) => row.id === dossier.src)?.short}
              {edgesInCell(dossier.dst, dossier.src).length === 0
                ? " (пусто)"
                : ` · ${edgesInCell(dossier.dst, dossier.src)
                    .map((edge) => edge.kind)
                    .join(", ")}`}
            </li>
          ) : null}
          {pick?.kind === "cell" && pick.src !== pick.dst ? (
            <li className="text-[#7dd3fc]">
              обратная: {places.find((row) => row.id === pick.dst)?.short} →{" "}
              {places.find((row) => row.id === pick.src)?.short}
              {edgesInCell(pick.dst, pick.src).length === 0 ? " (пусто)" : ""}
            </li>
          ) : null}
        </ul>
      ) : bag ? (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] leading-5 text-[#d4d4d4]">
          <li className="font-mono text-[#7dd3fc]">
            {bag.id}
            <span className="text-[#737373]"> · мешок {bag.shape}</span>
          </li>
          <li>
            {bag.dir === "out" ? "ребро до вилки" : "ребро после схода"}
            <span className="text-[#737373]"> · </span>
            {bag.kind}
            {bagOpMark(bag)}
            {"fold" in bag && bag.fold ? "↻" : ""}
          </li>
          <li>
            члены:{" "}
            {bagPlaceMembers(bag)
              .map((id) => places.find((row) => row.id === id)?.short)
              .join(" ∥ ")}
          </li>
          <li>{bag.note}</li>
        </ul>
      ) : place ? (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] leading-5 text-[#d4d4d4]">
          <li className="font-mono text-[#7dd3fc]">
            {place.label}
            <span className="text-[#737373]"> · {place.short}</span>
          </li>
          <li>
            {cluster?.title}
            <span className="text-[#737373]"> · </span>
            {place.sort}
            <span className="text-[#737373]"> · </span>
            <span className={place.lock === "formula" ? "text-[#7dd3fc]" : ""}>
              {place.lock}
            </span>
          </li>
          <li className="font-mono text-[11px] text-[#a3a3a3]">{place.key}</li>
          <li>{place.note}</li>
          <li className="w-full text-[#a3a3a3]">
            исходящие:{" "}
            {touch.filter((edge) => edge.src === place.id).length
              ? touch
                  .filter((edge) => edge.src === place.id)
                  .map(
                    (edge) =>
                      `${edge.kind}→${places.find((row) => row.id === edge.dst)?.short}`,
                  )
                  .join(" · ")
              : "нет"}
          </li>
          <li className="w-full text-[#a3a3a3]">
            входящие:{" "}
            {touch.filter((edge) => edge.dst === place.id).length
              ? touch
                  .filter((edge) => edge.dst === place.id)
                  .map(
                    (edge) =>
                      `${places.find((row) => row.id === edge.src)?.short}→${edge.kind}`,
                  )
                  .join(" · ")
              : "нет"}
          </li>
        </ul>
      ) : pick?.kind === "cell" ? (
        <p className="text-[12px] text-[#737373]">
          пустая клетка
          {pick.src !== pick.dst ? " · обратная подсвечена" : ""}
        </p>
      ) : (
        <p className="text-[12px] text-[#737373]">
          кликните место или ребро — config только переключает рельсу
        </p>
      )}
    </div>
  );
}

const RAIL = {
  nodeH: 34,
  pillH: 18,
  stem: 24,
  joinStem: 14,
  laneGap: 62,
  bagGap: 28,
  framePad: 12,
  caption: 14,
  padX: 10,
  padY: 28,
  arrow: 8,
  opInset: 5,
};

type RailPrim =
  | { k: "place"; id: string; x: number; y: number; w: number; loop?: string }
  | {
      k: "pill";
      label: string;
      x: number;
      y: number;
      w: number;
      edgeId?: string;
      bagId?: string;
      fold?: boolean;
      title?: string;
    }
  | { k: "path"; d: string; dashed?: boolean; edgeId?: string; bagId?: string }
  | { k: "arrow"; x: number; y: number; edgeId?: string; bagId?: string };

type Ctx = {
  prims: RailPrim[];
  x: number;
  minY: number;
  maxY: number;
  lastPlace: { id: string; x: number; y: number; w: number } | null;
  glue: boolean;
};

type Box = {
  left: number;
  right: number;
  portY: number;
  top: number;
  bottom: number;
};

function pillW(label: string) {
  return Math.max(34, Math.round(label.length * 7.4 + 16));
}

function nodeW(short: string) {
  return Math.max(72, Math.round(short.length * 7.6 + 22));
}

function laneYs(n: number) {
  return Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * RAIL.laneGap);
}

function forkJoinYs(n: number, centerY: number) {
  return laneYs(Math.max(n, 2)).map((y) => y + centerY);
}

function forkSpan(_n: number) {
  return RAIL.stem;
}

function sCurve(x0: number, y0: number, x1: number, y1: number) {
  const c = Math.abs(x1 - x0) * 0.5;
  return `M ${x0} ${y0} C ${x0 + c} ${y0}, ${x1 - c} ${y1}, ${x1} ${y1}`;
}

function noteY(ctx: Ctx, y: number, extra: number) {
  ctx.minY = Math.min(ctx.minY, y - extra);
  ctx.maxY = Math.max(ctx.maxY, y + extra);
}

function addPath(
  ctx: Ctx,
  d: string,
  dashed?: boolean,
  edgeId?: string,
  bagId?: string,
) {
  ctx.prims.push({ k: "path", d, dashed, edgeId, bagId });
}

function addH(
  ctx: Ctx,
  x1: number,
  x2: number,
  y: number,
  dashed?: boolean,
  edgeId?: string,
  arrow?: boolean,
  bagId?: string,
) {
  const end = arrow ? x2 - RAIL.arrow : x2;
  if (end > x1 + 0.5) {
    addPath(ctx, `M ${x1} ${y} H ${end}`, dashed, edgeId, bagId);
  }
  if (arrow) {
    ctx.prims.push({ k: "arrow", x: x2, y, edgeId, bagId });
  }
}

function addPlaceAt(ctx: Ctx, id: string, x: number, y: number, loop?: string) {
  const place = places.find((row) => row.id === id);
  if (!place) {
    return 0;
  }
  const w = nodeW(place.short);
  ctx.prims.push({ k: "place", id, x, y, w, loop });
  noteY(
    ctx,
    y,
    RAIL.nodeH / 2 + (loop || place.sort === "seq" ? RAIL.pillH + 8 : 0),
  );
  return w;
}

function addPlace(ctx: Ctx, id: string, loop?: string) {
  const w = addPlaceAt(ctx, id, ctx.x, 0, loop);
  ctx.lastPlace = { id, x: ctx.x, y: 0, w };
  ctx.x += w;
}

function attachLoop(ctx: Ctx, edgeId: string) {
  for (let i = ctx.prims.length - 1; i >= 0; i -= 1) {
    const prim = ctx.prims[i];
    if (prim.k === "place" && prim.id === ctx.lastPlace?.id) {
      prim.loop = edgeId;
      noteY(ctx, prim.y, RAIL.nodeH / 2 + RAIL.pillH + 8);
      return;
    }
  }
}

function ensurePlace(ctx: Ctx, id: string, loop?: string) {
  if (ctx.lastPlace?.id === id) {
    if (loop) {
      attachLoop(ctx, loop);
    }
    return;
  }
  if (
    ctx.lastPlace &&
    Math.abs(ctx.x - (ctx.lastPlace.x + ctx.lastPlace.w)) < 0.5
  ) {
    ctx.x += RAIL.joinStem + 10;
  }
  addPlace(ctx, id, loop);
}

function bagTitle(bag: Bag) {
  const members = bagPlaceMembers(bag)
    .map((id) => places.find((row) => row.id === id)?.short)
    .join(" ∥ ");
  const fold = "fold" in bag && bag.fold ? "↻" : "";
  return [
    `${bag.id} · мешок ${bag.shape} (не Sequence членов, не «все боксы параллельны»)`,
    `${bagOpMark(bag)} — мешок: вилка ко всем членам, сход со всех`,
    bag.dir === "out"
      ? `ребро ${bag.kind}${bagOpMark(bag)}${fold} до вилки`
      : `ребро ${bag.kind}${bagOpMark(bag)}${fold} после схода`,
    `члены: ${members}`,
    `кадр inner = happens-before вложенного мешка`,
    bag.note,
  ].join(" · ");
}

function addOpPill(ctx: Ctx, bag: Bag, x: number, y: number) {
  const label = bagOpMark(bag);
  const w = pillW(label);
  ctx.prims.push({
    k: "pill",
    label,
    x,
    y,
    w,
    bagId: bag.id,
    title: bagTitle(bag),
  });
  noteY(ctx, y, RAIL.pillH / 2 + 4);
  return w;
}

function addBagForkStart(
  ctx: Ctx,
  bag: Bag,
  forkX: number,
  centerY: number,
  ys: number[],
  dashed: boolean,
  markOp: boolean,
) {
  const opW = markOp ? pillW(bagOpMark(bag)) : 0;
  const origin = markOp ? forkX + opW - RAIL.opInset : forkX + RAIL.stem;
  if (!markOp) {
    addH(ctx, forkX, origin, centerY, dashed, undefined, false, bag.id);
  }
  const span = forkSpan(Math.max(ys.length, 2));
  const laneX = origin + span;
  ys.forEach((y) => {
    addPath(ctx, sCurve(origin, centerY, laneX, y), dashed, undefined, bag.id);
    addH(ctx, laneX, laneX + RAIL.stem, y, dashed, undefined, false, bag.id);
  });
  if (markOp) {
    addOpPill(ctx, bag, forkX, centerY);
  }
  ctx.x = laneX + RAIL.stem;
  return ctx.x;
}

function addBagJoinPlane(
  ctx: Ctx,
  bag: Bag,
  ports: { right: number; y: number }[],
  centerY: number,
  dashed: boolean,
  markOp: boolean,
) {
  const aligned = Math.max(...ports.map((port) => port.right));
  const curve0 = aligned + RAIL.stem;
  const curve1 = curve0 + RAIL.stem;
  const hit = markOp ? curve1 + RAIL.opInset : curve1;
  ports.forEach((port) => {
    addH(ctx, port.right, curve0, port.y, dashed, undefined, false, bag.id);
    addPath(
      ctx,
      sCurve(curve0, port.y, hit, centerY),
      dashed,
      undefined,
      bag.id,
    );
  });
  if (markOp) {
    const opW = addOpPill(ctx, bag, curve1, centerY);
    ctx.x = curve1 + opW;
    return;
  }
  ctx.x = curve1;
}

function addBagKind(ctx: Ctx, bag: Bag, y: number, dashed: boolean) {
  const bagId = bag.id;
  const kind = kindMark[bag.kind];
  const fold = "fold" in bag && bag.fold;
  const kw = pillW(kind);
  addH(ctx, ctx.x, ctx.x + RAIL.stem, y, dashed, undefined, false, bagId);
  ctx.x += RAIL.stem;
  ctx.prims.push({
    k: "pill",
    label: kind,
    x: ctx.x,
    y,
    w: kw,
    bagId,
    fold,
  });
  noteY(ctx, y, RAIL.pillH / 2 + (fold ? RAIL.pillH + 8 : 0));
  ctx.x += kw;
  addH(ctx, ctx.x, ctx.x + RAIL.stem, y, dashed, undefined, true, bagId);
  ctx.x += RAIL.stem;
}

function bagDashed(bag: Bag) {
  return bagKindEdges(bag).some((id) => {
    const edge = edges.find((row) => row.id === id);
    return edge?.inTopo === 0;
  });
}

function estimateInH(bag: Bag, inner: readonly string[]): number {
  const members = bagMembers(bag, inner);
  const body = members.reduce((h: number, member) => {
    if (member.t === "place") {
      return h + RAIL.laneGap;
    }
    const child = bagOf(member.id);
    return h + (child ? estimateInH(child, []) : RAIL.laneGap);
  }, 0);
  return Math.max(RAIL.nodeH, body);
}

function drawBag(
  ctx: Ctx,
  bag: Bag,
  inner: readonly string[],
  leftX: number,
  centerY: number,
): Box {
  const dashed = bagDashed(bag);
  if (bag.dir === "out") {
    return drawBagOut(ctx, bag, leftX, centerY, dashed);
  }
  return drawBagIn(ctx, bag, inner, leftX, centerY, dashed);
}

function drawBagOut(
  ctx: Ctx,
  bag: Bag,
  leftX: number,
  centerY: number,
  dashed: boolean,
): Box {
  const members = bagPlaceMembers(bag);
  const n = members.length;
  const ys = forkJoinYs(n, centerY);
  const src = "src" in bag ? bag.src : undefined;
  let x = leftX;
  if (src) {
    if (ctx.lastPlace?.id === src) {
      x = ctx.lastPlace.x + ctx.lastPlace.w;
    } else {
      x += addPlaceAt(ctx, src, x, centerY);
    }
  }
  ctx.x = x;
  addBagKind(ctx, bag, centerY, dashed);
  const memberLeft = addBagForkStart(
    ctx,
    bag,
    ctx.x,
    centerY,
    ys,
    dashed,
    true,
  );
  members.forEach((place, i) => {
    addPlaceAt(ctx, place, memberLeft, ys[i]);
    noteY(ctx, ys[i], RAIL.nodeH / 2);
  });
  const ports = ys.map((y, i) => ({
    right:
      i < n
        ? memberLeft +
          nodeW(places.find((row) => row.id === members[i])?.short ?? "")
        : memberLeft,
    y,
  }));
  addBagJoinPlane(ctx, bag, ports, centerY, dashed, false);
  ctx.lastPlace = src ? { id: src, x: ctx.x, y: centerY, w: 0 } : ctx.lastPlace;
  return {
    left: leftX,
    right: ctx.x,
    portY: centerY,
    top: Math.min(...ys) - RAIL.nodeH / 2,
    bottom: Math.max(...ys) + RAIL.nodeH / 2,
  };
}

function drawBagIn(
  ctx: Ctx,
  bag: Bag,
  inner: readonly string[],
  leftX: number,
  centerY: number,
  dashed: boolean,
): Box {
  const members = bagMembers(bag, inner);
  const memberHeights = members.map((member) => {
    if (member.t === "place") {
      return RAIL.laneGap;
    }
    const child = bagOf(member.id);
    return child ? estimateInH(child, []) : RAIL.laneGap;
  });
  const heights =
    memberHeights.length >= 2
      ? memberHeights
      : [
          ...memberHeights,
          ...Array(2 - memberHeights.length).fill(RAIL.laneGap),
        ];
  const totalH = heights.reduce((a, b) => a + b, 0);
  let cursor = centerY - totalH / 2;
  const ys = heights.map((h) => {
    const cy = cursor + h / 2;
    cursor += h;
    return cy;
  });
  const memberLeft = addBagForkStart(
    ctx,
    bag,
    leftX,
    centerY,
    ys,
    dashed,
    false,
  );
  const ports: { right: number; y: number }[] = [];
  members.forEach((member, i) => {
    const cy = ys[i];
    if (member.t === "place") {
      const w = addPlaceAt(ctx, member.id, memberLeft, cy);
      ports.push({ right: memberLeft + w, y: cy });
    } else {
      const child = bagOf(member.id)!;
      const box = drawBag(ctx, child, [], memberLeft, cy);
      ports.push({ right: box.right, y: box.portY });
    }
  });
  if (members.length === 0) {
    ys.forEach((y) => ports.push({ right: memberLeft, y }));
  } else if (ports.length < ys.length) {
    ys.slice(ports.length).forEach((y) => ports.push({ right: memberLeft, y }));
  }
  addBagJoinPlane(ctx, bag, ports, centerY, dashed, true);
  addBagKind(ctx, bag, centerY, dashed);
  const destId = "dst" in bag ? bag.dst : undefined;
  const destW = destId ? addPlaceAt(ctx, destId, ctx.x, centerY) : 0;
  const destRight = ctx.x + destW;
  ctx.x = destRight;
  if (destId) {
    ctx.lastPlace = { id: destId, x: destRight - destW, y: centerY, w: destW };
  }
  const ysAll = ports.map((port) => port.y);
  return {
    left: leftX,
    right: destRight,
    portY: centerY,
    top: Math.min(centerY, ...ysAll) - RAIL.nodeH / 2,
    bottom: Math.max(centerY, ...ysAll) + RAIL.nodeH / 2,
  };
}

function addLinePill(
  ctx: Ctx,
  label: string,
  y: number,
  edgeId?: string,
  dashed?: boolean,
  arrow?: boolean,
  fold?: boolean,
) {
  const w = pillW(label);
  addH(ctx, ctx.x, ctx.x + RAIL.stem, y, dashed, edgeId);
  ctx.x += RAIL.stem;
  ctx.prims.push({ k: "pill", label, x: ctx.x, y, w, edgeId, fold });
  noteY(ctx, y, RAIL.pillH / 2 + (fold ? RAIL.pillH + 8 : 0));
  ctx.x += w;
  addH(ctx, ctx.x, ctx.x + RAIL.stem, y, dashed, edgeId, arrow);
  ctx.x += RAIL.stem;
}

function addSpineEdge(ctx: Ctx, edgeId: string, label?: string) {
  const edge = edges.find((row) => row.id === edgeId);
  if (!edge) {
    return;
  }
  addLinePill(
    ctx,
    label ?? kindMark[edge.kind],
    0,
    edge.id,
    edge.inTopo === 0,
    true,
    isFold(edge),
  );
}

type RailEdge = Omit<(typeof edges)[number], "src" | "dst"> & {
  src: string;
  dst: string;
};

function connectExisting(
  ctx: Ctx,
  src: { id: string; x: number; y: number; w: number },
  dst: { id: string; x: number; y: number; w: number },
  edge: RailEdge,
) {
  const label = kindMark[edge.kind];
  const pw = pillW(label);
  const x0 = src.x + src.w;
  const y0 = src.y;
  const x1 = dst.x;
  const y1 = dst.y;
  const detour = x1 < x0 + pw + RAIL.stem * 2;
  const yPill = detour ? Math.max(y0, y1) + RAIL.laneGap : y1;
  const pillX = detour ? Math.min(x0, x1) + RAIL.stem : x0 + RAIL.stem;
  addPath(ctx, sCurve(x0, y0, pillX, yPill), edge.inTopo === 0, edge.id);
  ctx.prims.push({
    k: "pill",
    label,
    x: pillX,
    y: yPill,
    w: pw,
    edgeId: edge.id,
    fold: isFold(edge),
  });
  if (isFold(edge)) {
    noteY(ctx, yPill, RAIL.pillH / 2 + RAIL.pillH + 8);
  }
  const xAfter = pillX + pw;
  if (detour || Math.abs(yPill - y1) > 0.5) {
    addPath(ctx, sCurve(xAfter, yPill, x1, y1), edge.inTopo === 0, edge.id);
    ctx.prims.push({ k: "arrow", x: x1, y: y1, edgeId: edge.id });
  } else {
    addH(ctx, xAfter, x1, y1, edge.inTopo === 0, edge.id, true);
  }
  noteY(ctx, yPill, Math.max(RAIL.nodeH, RAIL.pillH) / 2);
  noteY(ctx, y1, RAIL.nodeH / 2);
}

function hangDest(
  ctx: Ctx,
  src: { id: string; x: number; y: number; w: number },
  edge: RailEdge,
) {
  const y = src.y + RAIL.laneGap;
  const label = kindMark[edge.kind];
  const pw = pillW(label);
  const x0 = src.x + src.w / 2;
  const y0 = src.y + RAIL.nodeH / 2;
  const pillX = src.x + src.w + RAIL.stem;
  addPath(
    ctx,
    `M ${x0} ${y0} C ${x0} ${y}, ${pillX} ${y}, ${pillX} ${y}`,
    edge.inTopo === 0,
    edge.id,
  );
  ctx.prims.push({
    k: "pill",
    label,
    x: pillX,
    y,
    w: pw,
    edgeId: edge.id,
    fold: isFold(edge),
  });
  if (isFold(edge)) {
    noteY(ctx, y, RAIL.pillH / 2 + RAIL.pillH + 8);
  }
  const destX = pillX + pw + RAIL.stem;
  addH(ctx, pillX + pw, destX, y, edge.inTopo === 0, edge.id, true);
  addPlaceAt(ctx, edge.dst, destX, y);
  noteY(ctx, y, Math.max(RAIL.nodeH, RAIL.pillH) / 2);
}

function drawXor(ctx: Ctx, edgeList: (typeof edges)[number][]) {
  if (!edgeList[0]) {
    return;
  }
  ensurePlace(ctx, edgeList[0].src);
  addH(ctx, ctx.x, ctx.x + RAIL.stem, 0, false, undefined, true);
  ctx.x += RAIL.stem;
  const xorW = pillW("XOR");
  const xorX = ctx.x;
  const n = edgeList.length;
  const ys = laneYs(n);
  const origin = xorX + xorW - RAIL.opInset;
  const span = forkSpan(n);
  const laneX = origin + span;
  const destW = Math.max(
    ...edgeList.map((edge) =>
      nodeW(places.find((row) => row.id === edge.dst)?.short ?? ""),
    ),
  );
  edgeList.forEach((edge, i) => {
    const y = ys[i];
    addPath(ctx, sCurve(origin, 0, laneX, y), edge.inTopo === 0, edge.id);
    let lx = laneX;
    addH(ctx, lx, lx + RAIL.stem, y, edge.inTopo === 0, edge.id);
    lx += RAIL.stem;
    const label = kindMark[edge.kind];
    const w = pillW(label);
    ctx.prims.push({ k: "pill", label, x: lx, y, w, edgeId: edge.id });
    lx += w;
    addH(ctx, lx, lx + RAIL.stem, y, edge.inTopo === 0, edge.id, true);
    addPlaceAt(ctx, edge.dst, lx + RAIL.stem, y);
    noteY(ctx, y, RAIL.nodeH / 2);
  });
  ctx.prims.push({ k: "pill", label: "XOR", x: xorX, y: 0, w: xorW });
  noteY(ctx, 0, RAIL.pillH / 2 + 4);
  ctx.x = laneX + RAIL.stem + pillW("prefetch") + RAIL.stem + destW;
}

function stepDrawsPlace(
  step: (typeof configs)[number]["steps"][number],
  placeId: string,
) {
  const bag = bagOf(step.atom);
  if (!bag) {
    return false;
  }
  const inner = "inner" in step ? step.inner : [];
  return bagMembers(bag, inner).some((member) => {
    if (member.t === "place") {
      return member.id === placeId;
    }
    const child = bagOf(member.id);
    return Boolean(
      child && bagPlaceMembers(child).some((id) => id === placeId),
    );
  });
}

function layoutConfig(configId: ConfigId) {
  const config = configs.find((row) => row.id === configId);
  const ctx: Ctx = {
    prims: [],
    x: 0,
    minY: -RAIL.nodeH / 2,
    maxY: RAIL.nodeH / 2,
    lastPlace: null,
    glue: false,
  };
  if (!config) {
    return ctx;
  }
  if (config.kind === "xor") {
    const options = config.steps
      .map((step) => edges.find((edge) => edge.id === step.atom))
      .filter((edge): edge is (typeof edges)[number] => Boolean(edge));
    drawXor(ctx, options);
    return ctx;
  }
  config.steps.forEach((step, index) => {
    const inner = "inner" in step ? step.inner : [];
    const bag = bagOf(step.atom);
    const edge = edges.find((row) => row.id === step.atom);
    const place = places.find((row) => row.id === step.atom);
    const next = config.steps[index + 1];
    if (bag) {
      const srcId = bag.dir === "out" && "src" in bag ? bag.src : undefined;
      const continueChain =
        ctx.glue || Boolean(srcId && ctx.lastPlace?.id === srcId);
      if (ctx.lastPlace && !continueChain) {
        ctx.x =
          Math.max(ctx.x, ctx.lastPlace.x + ctx.lastPlace.w) + RAIL.bagGap;
      }
      ctx.glue = false;
      drawBag(ctx, bag, inner, ctx.x, 0);
    } else if (edge && edge.src === edge.dst) {
      const existing = [...ctx.prims]
        .reverse()
        .find((prim) => prim.k === "place" && prim.id === edge.src);
      if (existing && existing.k === "place") {
        existing.loop = edge.id;
        noteY(ctx, existing.y, RAIL.nodeH / 2 + RAIL.pillH + 8);
      } else {
        ensurePlace(ctx, edge.src, edge.id);
      }
    } else if (edge) {
      const drawnSrc = [...ctx.prims]
        .reverse()
        .find((prim) => prim.k === "place" && prim.id === edge.src);
      const drawnDst = [...ctx.prims]
        .reverse()
        .find((prim) => prim.k === "place" && prim.id === edge.dst);
      if (
        edge.kind === "placeholder" &&
        drawnDst &&
        drawnDst.k === "place" &&
        ctx.lastPlace?.id === edge.dst
      ) {
        hangDest(ctx, drawnDst, {
          ...edge,
          src: edge.dst,
          dst: edge.src,
        });
      } else if (
        drawnSrc &&
        drawnSrc.k === "place" &&
        drawnDst &&
        drawnDst.k === "place"
      ) {
        connectExisting(ctx, drawnSrc, drawnDst, edge);
      } else if (
        drawnSrc &&
        drawnSrc.k === "place" &&
        ctx.lastPlace?.id !== edge.src
      ) {
        hangDest(ctx, drawnSrc, edge);
      } else if (
        drawnDst &&
        drawnDst.k === "place" &&
        ctx.lastPlace?.id === edge.dst
      ) {
        hangDest(ctx, drawnDst, {
          ...edge,
          src: edge.dst,
          dst: edge.src,
        });
      } else {
        ensurePlace(ctx, edge.src);
        addSpineEdge(ctx, edge.id);
        if (!(next && stepDrawsPlace(next, edge.dst))) {
          ensurePlace(ctx, edge.dst);
        } else {
          ctx.glue = true;
        }
      }
    } else if (place) {
      ensurePlace(ctx, place.id);
    }
  });
  return ctx;
}

function strokeOf(pick: Pick | null, edgeId?: string, bagId?: string) {
  if (bagId && bagOn(pick, bagId)) {
    return "#7dd3fc";
  }
  if (!edgeId) {
    return "#737373";
  }
  const edge = edges.find((row) => row.id === edgeId);
  if (!edgeOn(pick, edgeId)) {
    return "#737373";
  }
  if (edge?.kind === "prefetch") {
    return "#c4b5fd";
  }
  if (edge?.kind === "placeholder") {
    return "#86efac";
  }
  return "#7dd3fc";
}

function ConfigRail({
  configId,
  pick,
  onEdge,
  onPlace,
  onBag,
}: {
  configId: ConfigId;
  pick: Pick | null;
  onEdge: (id: string) => void;
  onPlace: (id: string) => void;
  onBag: (id: string) => void;
}) {
  const ctx = useMemo(() => layoutConfig(configId), [configId]);
  const width = ctx.x + RAIL.padX * 2;
  const height = ctx.maxY - ctx.minY + RAIL.padY * 2;
  const ox = RAIL.padX;
  const oy = RAIL.padY - ctx.minY;
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="overflow-visible"
      aria-label="рельса config"
    >
      <g transform={`translate(${ox} ${oy})`}>
        {ctx.prims.map((prim, index) => {
          if (prim.k === "path") {
            const stroke = strokeOf(pick, prim.edgeId, prim.bagId);
            return (
              <g key={`p${index}`}>
                {prim.edgeId || prim.bagId ? (
                  <path
                    d={prim.d}
                    fill="none"
                    stroke="transparent"
                    strokeWidth="14"
                    className="cursor-pointer"
                    onClick={() =>
                      prim.edgeId
                        ? onEdge(prim.edgeId)
                        : prim.bagId
                          ? onBag(prim.bagId)
                          : undefined
                    }
                  />
                ) : null}
                <path
                  d={prim.d}
                  fill="none"
                  stroke={stroke}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={prim.dashed ? "6 5" : undefined}
                  className={
                    prim.edgeId || prim.bagId
                      ? "pointer-events-none"
                      : undefined
                  }
                />
              </g>
            );
          }
          if (prim.k === "arrow") {
            const fill = strokeOf(pick, prim.edgeId, prim.bagId);
            return (
              <polygon
                key={`a${index}`}
                points={`${prim.x},${prim.y} ${prim.x - 7},${prim.y - 3.5} ${prim.x - 7},${prim.y + 3.5}`}
                fill={fill}
                className={
                  prim.edgeId || prim.bagId ? "cursor-pointer" : undefined
                }
                onClick={
                  prim.edgeId
                    ? () => onEdge(prim.edgeId!)
                    : prim.bagId
                      ? () => onBag(prim.bagId!)
                      : undefined
                }
              />
            );
          }
          if (prim.k === "pill") {
            const on = prim.bagId
              ? bagOn(pick, prim.bagId) ||
                (prim.edgeId ? edgeOn(pick, prim.edgeId) : false)
              : prim.edgeId
                ? edgeOn(pick, prim.edgeId)
                : true;
            const fill = on ? "#3b82f6" : "#2a2a2a";
            const color = on ? "#ffffff" : "#a3a3a3";
            const cy = prim.y;
            const lw = pillW("n");
            const loopY = cy - RAIL.pillH / 2 - RAIL.pillH / 2 - 6;
            const pillX = prim.x + (prim.w - lw) / 2;
            const loopStroke = strokeOf(pick, prim.edgeId, prim.bagId);
            return (
              <g
                key={`b${index}`}
                className={
                  prim.edgeId || prim.bagId ? "cursor-pointer" : undefined
                }
                onClick={
                  prim.bagId
                    ? () => onBag(prim.bagId!)
                    : prim.edgeId
                      ? () => onEdge(prim.edgeId!)
                      : undefined
                }
              >
                {prim.title ? <title>{prim.title}</title> : null}
                {prim.fold ? (
                  <g>
                    <path
                      d={`M ${prim.x + 8} ${cy - RAIL.pillH / 2} C ${prim.x + 8} ${loopY}, ${pillX} ${loopY}, ${pillX} ${loopY}`}
                      fill="none"
                      stroke={loopStroke}
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeDasharray="6 5"
                    />
                    <path
                      d={`M ${pillX + lw} ${loopY} C ${prim.x + prim.w - 8} ${loopY}, ${prim.x + prim.w - 8} ${cy - RAIL.pillH / 2}, ${prim.x + prim.w - 8} ${cy - RAIL.pillH / 2}`}
                      fill="none"
                      stroke={loopStroke}
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeDasharray="6 5"
                    />
                    <rect
                      x={pillX}
                      y={loopY - RAIL.pillH / 2}
                      width={lw}
                      height={RAIL.pillH}
                      rx={RAIL.pillH / 2}
                      fill={on ? "#3b82f6" : "#2a2a2a"}
                    />
                    <text
                      x={pillX + lw / 2}
                      y={loopY + 0.5}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={on ? "#ffffff" : "#a3a3a3"}
                      fontFamily="ui-monospace, monospace"
                      fontSize="9"
                      fontWeight="700"
                    >
                      n
                    </text>
                  </g>
                ) : null}
                <rect
                  x={prim.x}
                  y={cy - RAIL.pillH / 2}
                  width={prim.w}
                  height={RAIL.pillH}
                  rx={RAIL.pillH / 2}
                  fill={fill}
                />
                <text
                  x={prim.x + prim.w / 2}
                  y={cy + 0.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={color}
                  fontFamily="ui-monospace, monospace"
                  fontSize="9"
                  fontWeight="700"
                  letterSpacing="0.06em"
                >
                  {prim.label.toUpperCase()}
                </text>
              </g>
            );
          }
          const on = placeOn(pick, prim.id);
          const loopEdge = prim.loop
            ? edges.find((row) => row.id === prim.loop)
            : undefined;
          const loopLabel = loopEdge ? kindMark[loopEdge.kind] : "";
          const lw = loopLabel ? pillW(loopLabel) : 0;
          const loopY = prim.y - RAIL.nodeH / 2 - RAIL.pillH / 2 - 6;
          const loopOn = prim.loop ? edgeOn(pick, prim.loop) : false;
          const loopFill = loopOn ? "#3b82f6" : "#2a2a2a";
          const loopStroke = prim.loop ? strokeOf(pick, prim.loop) : "#737373";
          const pillX = prim.x + (prim.w - lw) / 2;
          return (
            <g key={`n${index}`}>
              {loopEdge ? (
                <g
                  className="cursor-pointer"
                  onClick={() => onEdge(loopEdge.id)}
                >
                  <path
                    d={`M ${prim.x + 10} ${prim.y - RAIL.nodeH / 2} C ${prim.x + 10} ${loopY}, ${pillX} ${loopY}, ${pillX} ${loopY}`}
                    fill="none"
                    stroke={loopStroke}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray={loopEdge.inTopo === 0 ? "6 5" : undefined}
                  />
                  <path
                    d={`M ${pillX + lw} ${loopY} C ${prim.x + prim.w - 10} ${loopY}, ${prim.x + prim.w - 10} ${prim.y - RAIL.nodeH / 2}, ${prim.x + prim.w - 10} ${prim.y - RAIL.nodeH / 2}`}
                    fill="none"
                    stroke={loopStroke}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray={loopEdge.inTopo === 0 ? "6 5" : undefined}
                  />
                  <rect
                    x={pillX}
                    y={loopY - RAIL.pillH / 2}
                    width={lw}
                    height={RAIL.pillH}
                    rx={RAIL.pillH / 2}
                    fill={loopFill}
                  />
                  <text
                    x={pillX + lw / 2}
                    y={loopY + 0.5}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={loopOn ? "#ffffff" : "#a3a3a3"}
                    fontFamily="ui-monospace, monospace"
                    fontSize="9"
                    fontWeight="700"
                    letterSpacing="0.06em"
                  >
                    {loopLabel.toUpperCase()}
                  </text>
                </g>
              ) : null}
              <g className="cursor-pointer" onClick={() => onPlace(prim.id)}>
                <rect
                  x={prim.x}
                  y={prim.y - RAIL.nodeH / 2}
                  width={prim.w}
                  height={RAIL.nodeH}
                  rx="6"
                  fill={on ? "#1a242c" : "#1a1a1a"}
                  stroke={on ? "#7dd3fc" : "#444"}
                  strokeWidth="2"
                  strokeDasharray={
                    places.find((row) => row.id === prim.id)?.lock === "formula"
                      ? "5 4"
                      : undefined
                  }
                />
                <text
                  x={prim.x + prim.w / 2}
                  y={prim.y + 1}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={on ? "#ededed" : "#d4d4d4"}
                  fontFamily="ui-monospace, monospace"
                  fontSize="11"
                >
                  {places.find((row) => row.id === prim.id)?.short}
                </text>
                {places.find((row) => row.id === prim.id)?.sort === "seq" ? (
                  <text
                    x={prim.x + prim.w / 2}
                    y={prim.y - RAIL.nodeH / 2 - 6}
                    textAnchor="middle"
                    fill="#7dd3fc"
                    fontFamily="ui-monospace, monospace"
                    fontSize="8"
                  >
                    seq
                  </text>
                ) : null}
              </g>
            </g>
          );
        })}
      </g>
    </svg>
  );
}
