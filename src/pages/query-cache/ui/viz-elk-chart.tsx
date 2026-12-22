import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import ELK from "elkjs";
import type { ElkExtendedEdge, ElkNode } from "elkjs";

export type VizTone = "event" | "write" | "read" | "focus";
export type VizFrame = "solid" | "dashed";
export type VizKind = "cell" | "screen" | "slot" | "projection";
export type VizGraph = {
  rootLabel: string;
  pack?: "flow" | "cluster";
  nodes: readonly {
    id: string;
    label: string;
    parentId: string | null;
    frame?: VizFrame;
    initial?: boolean;
    kind?: VizKind;
  }[];
  edges: readonly {
    id: string;
    source: string;
    target: string;
    label: string;
    tone?: VizTone;
  }[];
};

type LaidNode = {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  compound: boolean;
  frame: VizFrame;
  initial: boolean;
  kind?: VizKind;
};
type LaidEdge = {
  id: string;
  label: string;
  tone: VizTone;
  d: string;
  lx: number;
  ly: number;
  lw: number;
  lh: number;
};

const elk = new ELK();
const ROOT = "__viz_root";
const HEADER = 40;
const FONT =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, 'Open Sans', 'Helvetica Neue', sans-serif";
const BG = "#111";
const FG = "#fff";
const NODE_BG = "#2d2d2d";
const ACTIVE = "#679ae7";
const EDGE = "#fff";
const PILL_OFF = "#555";
const FOCUS = "#ff9800";
const FOCUS_OFF = "#5a4630";
const RADIUS = 4;

function pillWidth(label: string) {
  return Math.max(44, label.length * 7.2 + 20);
}

function toElkEdge(
  edge: VizGraph["edges"][number],
  initials: ReadonlySet<string>,
): ElkExtendedEdge {
  return {
    id: edge.id,
    sources: [edge.source],
    targets: [edge.target],
    labels: [
      {
        text: edge.label,
        width: pillWidth(edge.label),
        height: 22,
      },
    ],
    layoutOptions: initials.has(edge.source)
      ? { "elk.layered.priority.direction": "10" }
      : { "elk.layered.priority.direction": "1" },
  };
}

function leafBox(node: VizGraph["nodes"][number]): ElkNode {
  return {
    id: node.id,
    width: Math.max(128, node.label.length * 9 + 40),
    height: node.kind && node.kind !== "cell" ? 72 : 64,
  };
}

function kindMark(kind?: VizKind) {
  if (kind === "screen") return "экран";
  if (kind === "slot") return "слот";
  if (kind === "projection") return "проекция";
  return null;
}

function innerOptions() {
  return {
    "elk.algorithm": "layered",
    "elk.direction": "RIGHT",
    "elk.edgeRouting": "ORTHOGONAL",
    "elk.padding": `[top=${HEADER + 24},left=36,bottom=36,right=36]`,
    "elk.spacing.nodeNode": "52",
    "elk.layered.spacing.nodeNodeBetweenLayers": "120",
    "elk.layered.spacing.edgeNodeBetweenLayers": "48",
    "elk.layered.spacing.edgeEdgeBetweenLayers": "28",
    "elk.spacing.edgeNode": "36",
    "elk.spacing.edgeEdge": "24",
    "elk.spacing.edgeLabel": "16",
    "elk.edgeLabels.placement": "CENTER",
  };
}

function pathMid(points: { x: number; y: number }[]) {
  const head = points[0];
  if (!head) return { x: 0, y: 0 };
  let bestFrom = head;
  let bestTo = points[1] ?? head;
  let bestLen = -1;
  for (let index = 1; index < points.length; index++) {
    const from = points[index - 1];
    const to = points[index];
    if (!from || !to) continue;
    const len = Math.hypot(to.x - from.x, to.y - from.y);
    if (len > bestLen) {
      bestLen = len;
      bestFrom = from;
      bestTo = to;
    }
  }
  return {
    x: (bestFrom.x + bestTo.x) / 2,
    y: (bestFrom.y + bestTo.y) / 2,
  };
}

function pillOnPoints(points: { x: number; y: number }[], label: string) {
  const mid = pathMid(points);
  const lw = pillWidth(label);
  const lh = 22;
  return { lx: mid.x - lw / 2, ly: mid.y - lh / 2, lw, lh };
}

function edgePath(
  edge: ElkExtendedEdge,
  ox: number,
  oy: number,
): { d: string; lx: number; ly: number; lw: number; lh: number } | null {
  const section = edge.sections?.[0];
  if (!section) return null;
  const points = [
    section.startPoint,
    ...(section.bendPoints ?? []),
    section.endPoint,
  ].map((point) => ({ x: point.x + ox, y: point.y + oy }));
  const head = points[0];
  if (!head) return null;
  return {
    d: points
      .map((point, index) => `${index === 0 ? "M" : "L"}${point.x} ${point.y}`)
      .join(" "),
    ...pillOnPoints(points, edge.labels?.[0]?.text ?? ""),
  };
}

function ortho(
  from: { x: number; y: number; width: number; height: number },
  to: { x: number; y: number; width: number; height: number },
  label: string,
  slot: number,
) {
  const pitch = 24;
  const y1 = from.y + from.height / 2 + slot * pitch;
  const y2 = to.y + to.height / 2 + slot * pitch;
  const x1 = from.x + from.width;
  const x2 = to.x;
  const mx = (x1 + x2) / 2;
  const jog = 36 + Math.abs(slot) * 12;
  const d =
    x2 >= x1
      ? `M${x1} ${y1} L${mx} ${y1} L${mx} ${y2} L${x2} ${y2}`
      : `M${x1} ${y1} L${x1 + jog} ${y1} L${x1 + jog} ${y1 + jog} L${x2 - jog} ${y1 + jog} L${x2 - jog} ${y2} L${x2} ${y2}`;
  const points =
    x2 >= x1
      ? [
          { x: x1, y: y1 },
          { x: mx, y: y1 },
          { x: mx, y: y2 },
          { x: x2, y: y2 },
        ]
      : [
          { x: x1, y: y1 },
          { x: x1 + jog, y: y1 },
          { x: x1 + jog, y: y1 + jog },
          { x: x2 - jog, y: y1 + jog },
          { x: x2 - jog, y: y2 },
          { x: x2, y: y2 },
        ];
  return { d, ...pillOnPoints(points, label) };
}

function collectGroups(graph: VizGraph) {
  const parentIds = new Set(
    graph.nodes
      .map((node) => node.parentId)
      .filter((id): id is string => Boolean(id)),
  );
  const byId = new Map(graph.nodes.map((node) => [node.id, node]));
  if (parentIds.size === 0) {
    return [
      {
        id: ROOT,
        label: graph.rootLabel,
        frame: "solid" as VizFrame,
        leaves: [...graph.nodes],
        intra: [...graph.edges],
      },
    ];
  }
  return [...parentIds].map((id) => {
    const parent = byId.get(id);
    return {
      id,
      label: parent?.label ?? id,
      frame: parent?.frame ?? "solid",
      leaves: graph.nodes.filter((node) => node.parentId === id),
      intra: graph.edges.filter((edge) => {
        const a = byId.get(edge.source)?.parentId;
        const b = byId.get(edge.target)?.parentId;
        return a === id && b === id;
      }),
    };
  });
}

async function layoutOuter(
  graph: VizGraph,
  groups: ReturnType<typeof collectGroups>,
  inner: Map<string, ElkNode>,
): Promise<ElkNode> {
  const nested = groups.length > 1;
  if (!nested) {
    const box = inner.get(ROOT);
    return {
      id: ROOT,
      x: 0,
      y: 0,
      width: (box?.width ?? 0) + 8,
      height: (box?.height ?? 0) + 8,
      children: [
        {
          id: ROOT,
          x: 4,
          y: 4,
          width: box?.width ?? 0,
          height: box?.height ?? 0,
        },
      ],
    };
  }
  const children = groups.map((group) => {
    const box = inner.get(group.id);
    return {
      id: group.id,
      width: box?.width ?? 160,
      height: box?.height ?? 80,
    };
  });
  const pad = `[top=${HEADER + 28},left=32,bottom=32,right=32]`;
  if (graph.pack === "cluster") {
    try {
      return await elk.layout({
        id: ROOT,
        layoutOptions: {
          "elk.algorithm": "rectpacking",
          "elk.aspectRatio": "1.85",
          "elk.padding": pad,
          "elk.spacing.nodeNode": "96",
        },
        children,
      });
    } catch {
      return elk.layout({
        id: ROOT,
        layoutOptions: {
          "elk.algorithm": "box",
          "elk.padding": pad,
          "elk.spacing.nodeNode": "96",
        },
        children,
      });
    }
  }
  return elk.layout({
    id: ROOT,
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": "RIGHT",
      "elk.edgeRouting": "ORTHOGONAL",
      "elk.padding": pad,
      "elk.spacing.nodeNode": "96",
      "elk.layered.spacing.nodeNodeBetweenLayers": "120",
    },
    children,
  });
}

async function layoutGraph(graph: VizGraph) {
  const groups = collectGroups(graph);
  const nested = groups.length > 1;
  const inner = new Map<string, ElkNode>();
  for (const group of groups) {
    inner.set(
      group.id,
      await elk.layout({
        id: group.id,
        layoutOptions: innerOptions(),
        children: group.leaves.map((node) => leafBox(node)),
        edges: group.intra.map((edge) =>
          toElkEdge(
            edge,
            new Set(
              group.leaves
                .filter((node) => node.initial)
                .map((node) => node.id),
            ),
          ),
        ),
      }),
    );
  }
  const outer = await layoutOuter(graph, groups, inner);
  const nodes: LaidNode[] = [];
  const byLeaf = new Map<string, LaidNode>();
  if (nested) {
    nodes.push({
      id: ROOT,
      label: graph.rootLabel,
      x: 1,
      y: 1,
      width: (outer.width ?? 0) - 2,
      height: (outer.height ?? 0) - 2,
      compound: true,
      frame: "solid",
      initial: false,
      kind: undefined,
    });
  }
  for (const group of groups) {
    const slot = (outer.children ?? []).find((child) => child.id === group.id);
    const box = inner.get(group.id);
    const gx = slot?.x ?? 0;
    const gy = slot?.y ?? 0;
    nodes.push({
      id: group.id,
      label: group.label,
      x: gx,
      y: gy,
      width: box?.width ?? slot?.width ?? 0,
      height: box?.height ?? slot?.height ?? 0,
      compound: true,
      frame: group.frame,
      initial: false,
      kind: undefined,
    });
    for (const child of box?.children ?? []) {
      const leaf = group.leaves.find((node) => node.id === child.id);
      const laid = {
        id: child.id,
        label: leaf?.label ?? child.id,
        x: gx + (child.x ?? 0),
        y: gy + (child.y ?? 0),
        width: child.width ?? 0,
        height: child.height ?? 0,
        compound: false,
        frame: "solid" as VizFrame,
        initial: leaf?.initial ?? false,
        kind: leaf?.kind,
      };
      nodes.push(laid);
      byLeaf.set(child.id, laid);
    }
  }

  const edges: LaidEdge[] = [];
  const toneById = new Map(
    graph.edges.map((edge) => [edge.id, edge.tone ?? "event"] as const),
  );
  for (const group of groups) {
    const slot = (outer.children ?? []).find((child) => child.id === group.id);
    const box = inner.get(group.id);
    const gx = slot?.x ?? 0;
    const gy = slot?.y ?? 0;
    for (const raw of box?.edges ?? []) {
      const path = edgePath(raw as ElkExtendedEdge, gx, gy);
      if (!path) continue;
      edges.push({
        id: raw.id ?? "",
        label: (raw as ElkExtendedEdge).labels?.[0]?.text ?? "",
        tone: toneById.get(raw.id ?? "") ?? "event",
        ...path,
      });
    }
  }

  const byId = new Map(graph.nodes.map((node) => [node.id, node]));
  const pairCount = new Map<string, number>();
  for (const edge of graph.edges) {
    if (groups.length === 1) continue;
    if (byId.get(edge.source)?.parentId === byId.get(edge.target)?.parentId) {
      continue;
    }
    const key = `${edge.source}>${edge.target}`;
    const slot = pairCount.get(key) ?? 0;
    pairCount.set(key, slot + 1);
    const from = byLeaf.get(edge.source);
    const to = byLeaf.get(edge.target);
    if (!from || !to) continue;
    edges.push({
      id: edge.id,
      label: edge.label,
      tone: edge.tone ?? "event",
      ...ortho(from, to, edge.label, slot - 1),
    });
  }

  return {
    width: (outer.width ?? 0) + 8,
    height: (outer.height ?? 0) + 8,
    nodes,
    edges,
  };
}

function inside(parent: LaidNode, child: LaidNode) {
  return (
    child.x >= parent.x - 0.5 &&
    child.y >= parent.y - 0.5 &&
    child.x + child.width <= parent.x + parent.width + 0.5 &&
    child.y + child.height <= parent.y + parent.height + 0.5
  );
}

function clampZoom(value: number) {
  return Math.min(4, Math.max(0.25, value));
}

function clampPan(
  pan: { x: number; y: number },
  zoom: number,
  view: { width: number; height: number },
  graph: { width: number; height: number },
) {
  const slack = 72;
  function axis(pos: number, size: number, viewSize: number) {
    const minInside = slack;
    const maxInside = viewSize - size - slack;
    if (minInside <= maxInside) {
      return Math.min(maxInside, Math.max(minInside, pos));
    }
    return Math.min(slack, Math.max(viewSize - size - slack, pos));
  }
  return {
    x: axis(pan.x, graph.width * zoom, view.width),
    y: axis(pan.y, graph.height * zoom, view.height),
  };
}

function cameraAt(
  view: { width: number; height: number },
  graph: { width: number; height: number },
  zoom: number,
) {
  const nextZoom = clampZoom(zoom);
  return {
    zoom: nextZoom,
    pan: clampPan(
      {
        x: (view.width - graph.width * nextZoom) / 2,
        y: (view.height - graph.height * nextZoom) / 2,
      },
      nextZoom,
      view,
      graph,
    ),
  };
}

function fitCamera(
  view: { width: number; height: number },
  graph: { width: number; height: number },
) {
  return cameraAt(
    view,
    graph,
    Math.min(
      (view.width - 48) / Math.max(graph.width, 1),
      (view.height - 48) / Math.max(graph.height, 1),
    ),
  );
}

function startCamera(
  view: { width: number; height: number },
  graph: { width: number; height: number },
) {
  const fitted = Math.min(
    (view.width - 48) / Math.max(graph.width, 1),
    (view.height - 48) / Math.max(graph.height, 1),
  );
  return cameraAt(view, graph, fitted * 4);
}

function boxOf(
  laid: { nodes: LaidNode[]; edges: LaidEdge[] },
  target: { kind: "node" | "edge"; id: string },
) {
  if (target.kind === "edge") {
    const edge = laid.edges.find((row) => row.id === target.id);
    if (!edge) return null;
    return { x: edge.lx, y: edge.ly, width: edge.lw, height: edge.lh };
  }
  const node = laid.nodes.find((row) => row.id === target.id);
  if (!node) return null;
  return { x: node.x, y: node.y, width: node.width, height: node.height };
}

function panToBox(
  view: { width: number; height: number },
  zoom: number,
  box: { x: number; y: number; width: number; height: number },
  graph: { width: number; height: number },
) {
  return clampPan(
    {
      x: view.width / 2 - (box.x + box.width / 2) * zoom,
      y: view.height / 2 - (box.y + box.height / 2) * zoom,
    },
    zoom,
    view,
    graph,
  );
}

export function VizElkChart({
  graph,
  activeIds,
  enabledEdgeIds,
  pickEdgeId,
  onEdge,
  onNode,
  focusIds,
  badges,
  center,
}: {
  graph: VizGraph;
  activeIds: ReadonlySet<string>;
  enabledEdgeIds: ReadonlySet<string>;
  pickEdgeId?: string;
  onEdge: (edgeId: string) => void;
  onNode?: (nodeId: string) => void;
  focusIds?: ReadonlySet<string>;
  badges?: Readonly<Record<string, string>>;
  center?: { kind: "node" | "edge"; id: string };
}) {
  const markerId = useId().replace(/:/g, "");
  const viewRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ x: number; y: number } | null>(null);
  const hoverRef = useRef(false);
  const [layout, setLayout] = useState<{
    graph: VizGraph;
    laid: Awaited<ReturnType<typeof layoutGraph>> | null;
    fail: string | null;
  } | null>(null);
  const laid = layout?.graph === graph ? layout.laid : null;
  const fail = layout?.graph === graph ? layout.fail : null;
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 24, y: 24 });
  const [hand, setHand] = useState(false);
  const [space, setSpace] = useState(false);
  const [grabbing, setGrabbing] = useState(false);
  const graphKey = useMemo(() => JSON.stringify(graph), [graph]);
  const canPan = hand || space || grabbing;
  const panRef = useRef(pan);
  const zoomRef = useRef(zoom);
  const laidRef = useRef(laid);
  const centerRef = useRef(center);
  useLayoutEffect(() => {
    panRef.current = pan;
    zoomRef.current = zoom;
    laidRef.current = laid;
    centerRef.current = center;
  }, [pan, zoom, laid, center]);

  function boundPan(
    next: { x: number; y: number },
    nextZoom = zoomRef.current,
  ) {
    const view = viewRef.current;
    const graph = laidRef.current;
    if (!view || !graph) return next;
    return clampPan(
      next,
      nextZoom,
      { width: view.clientWidth, height: view.clientHeight },
      graph,
    );
  }

  useEffect(() => {
    let live = true;
    layoutGraph(graph)
      .then((next) => {
        if (live) setLayout({ graph, laid: next, fail: null });
      })
      .catch((error: unknown) => {
        if (!live) return;
        setLayout({
          graph,
          laid: null,
          fail: error instanceof Error ? error.message : "ELK layout failed",
        });
      });
    return () => {
      live = false;
    };
  }, [graph, graphKey]);

  useEffect(() => {
    const view = viewRef.current;
    if (!laid || !view) return;
    const frame = {
      width: view.clientWidth,
      height: view.clientHeight,
    };
    const next = startCamera(frame, laid);
    const box = centerRef.current ? boxOf(laid, centerRef.current) : null;
    setZoom(next.zoom);
    setPan(box ? panToBox(frame, next.zoom, box, laid) : next.pan);
  }, [graphKey, laid]);

  useEffect(() => {
    const view = viewRef.current;
    const graph = laidRef.current;
    const target = centerRef.current;
    if (!view || !graph || !target) return;
    const box = boxOf(graph, target);
    if (!box) return;
    setPan(
      panToBox(
        { width: view.clientWidth, height: view.clientHeight },
        zoomRef.current,
        box,
        graph,
      ),
    );
  }, [center?.kind, center?.id]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      if (event.ctrlKey || event.metaKey) {
        const rect = view.getBoundingClientRect();
        const px = event.clientX - rect.left;
        const py = event.clientY - rect.top;
        const current = zoomRef.current;
        const next = clampZoom(current * (event.deltaY < 0 ? 1.12 : 1 / 1.12));
        const now = panRef.current;
        setZoom(next);
        setPan(
          boundPan(
            {
              x: px - ((px - now.x) / current) * next,
              y: py - ((py - now.y) / current) * next,
            },
            next,
          ),
        );
        return;
      }
      setPan((current) =>
        boundPan({
          x: current.x - event.deltaX,
          y: current.y - event.deltaY,
        }),
      );
    };
    view.addEventListener("wheel", onWheel, { passive: false });
    return () => view.removeEventListener("wheel", onWheel);
  }, [laid]);

  useEffect(() => {
    const onDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || !hoverRef.current || event.repeat) return;
      event.preventDefault();
      setSpace(true);
    };
    const onUp = (event: KeyboardEvent) => {
      if (event.code !== "Space") return;
      setSpace(false);
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
    };
  }, []);

  if (fail) {
    return <p className="font-mono text-[10px] text-[#f87171]">{fail}</p>;
  }
  if (!laid) {
    return (
      <p className="font-mono text-[10px] text-[#737373]">раскладка ELK…</p>
    );
  }

  const compounds = laid.nodes.filter((node) => node.compound);
  const leaves = laid.nodes.filter((node) => !node.compound);

  return (
    <div
      ref={viewRef}
      onPointerEnter={() => {
        hoverRef.current = true;
      }}
      onPointerLeave={() => {
        hoverRef.current = false;
        dragRef.current = null;
        setGrabbing(false);
      }}
      onPointerDown={(event) => {
        const panNow = hand || space || event.button === 1;
        if (!panNow) return;
        event.preventDefault();
        viewRef.current?.setPointerCapture(event.pointerId);
        dragRef.current = { x: event.clientX, y: event.clientY };
        setGrabbing(true);
      }}
      onPointerMove={(event) => {
        const origin = dragRef.current;
        if (!origin) return;
        const dx = event.clientX - origin.x;
        const dy = event.clientY - origin.y;
        dragRef.current = { x: event.clientX, y: event.clientY };
        setPan((current) => boundPan({ x: current.x + dx, y: current.y + dy }));
      }}
      onPointerUp={() => {
        dragRef.current = null;
        setGrabbing(false);
      }}
      style={{
        position: "relative",
        height: 560,
        overflow: "hidden",
        background: BG,
        color: FG,
        fontFamily: FONT,
        fontSize: 14,
        touchAction: "none",
        cursor: grabbing ? "grabbing" : canPan ? "grab" : "default",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: laid.width,
          height: laid.height,
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: "0 0",
        }}
      >
        {compounds.map((node) => {
          const on =
            activeIds.has(node.id) ||
            leaves.some((leaf) => activeIds.has(leaf.id) && inside(node, leaf));
          const box = {
            position: "absolute" as const,
            left: node.x,
            top: node.y,
            width: node.width,
            height: node.height,
            boxSizing: "border-box" as const,
            background: "#1a1a1a",
            border: `2px ${node.frame} ${on ? ACTIVE : node.frame === "dashed" ? "#555" : NODE_BG}`,
            borderRadius: RADIUS,
            overflow: "hidden",
            opacity: on ? 1 : 0.7,
            pointerEvents: "none" as const,
          };
          const title = {
            padding: "8px 10px",
            fontWeight: 700,
            lineHeight: "20px",
            whiteSpace: "nowrap" as const,
            pointerEvents: "auto" as const,
          };
          return (
            <div key={node.id} style={box}>
              {onNode ? (
                <button
                  type="button"
                  onClick={() => onNode(node.id)}
                  onPointerDown={(event) => event.stopPropagation()}
                  style={{
                    ...title,
                    display: "block",
                    width: "100%",
                    border: 0,
                    background: "transparent",
                    color: "inherit",
                    font: "inherit",
                    textAlign: "left",
                    cursor: "pointer",
                  }}
                >
                  {node.label}
                </button>
              ) : (
                <div style={title}>{node.label}</div>
              )}
            </div>
          );
        })}
        <svg
          width={laid.width}
          height={laid.height}
          viewBox={`0 0 ${laid.width} ${laid.height}`}
          style={{ position: "absolute", inset: 0, overflow: "visible" }}
        >
          <defs>
            <marker
              id={`viz-arrow-${markerId}`}
              markerWidth="8"
              markerHeight="8"
              refX="7"
              refY="4"
              orient="auto"
            >
              <path d="M0 0 L8 4 L0 8 Z" fill={EDGE} />
            </marker>
            <marker
              id={`viz-arrow-focus-${markerId}`}
              markerWidth="8"
              markerHeight="8"
              refX="7"
              refY="4"
              orient="auto"
            >
              <path d="M0 0 L8 4 L0 8 Z" fill={FOCUS} />
            </marker>
          </defs>
          {laid.edges.map((edge) => {
            const on = enabledEdgeIds.has(edge.id) || pickEdgeId === edge.id;
            const focus = edge.tone === "focus";
            return (
              <path
                key={edge.id}
                d={edge.d}
                fill="none"
                stroke={focus ? FOCUS : EDGE}
                strokeWidth={on ? 1.6 : 1.2}
                strokeDasharray={focus ? "5 4" : undefined}
                opacity={on ? 1 : focus ? 0.4 : 0.22}
                markerEnd={`url(#viz-arrow${focus ? "-focus" : ""}-${markerId})`}
              />
            );
          })}
          {leaves
            .filter((node) => node.initial)
            .map((node) => (
              <g key={`init-${node.id}`} opacity={0.9}>
                <circle
                  cx={node.x - 10}
                  cy={node.y + node.height / 2}
                  r="4"
                  fill={EDGE}
                />
                <line
                  x1={node.x - 6}
                  y1={node.y + node.height / 2}
                  x2={node.x}
                  y2={node.y + node.height / 2}
                  stroke={EDGE}
                  strokeWidth="1.2"
                />
              </g>
            ))}
        </svg>
        {leaves.map((node) => {
          const on = activeIds.has(node.id);
          const focus = focusIds?.has(node.id) ?? false;
          const ghost = node.kind && node.kind !== "cell";
          const badge = badges?.[node.id];
          const mark = kindMark(node.kind);
          const box = {
            position: "absolute" as const,
            left: node.x,
            top: node.y,
            width: node.width,
            height: node.height,
            boxSizing: "border-box" as const,
            background: ghost ? "#1c1c1c" : NODE_BG,
            border: `2px ${ghost ? "dashed" : "solid"} ${on ? ACTIVE : focus ? FOCUS : ghost ? "#666" : NODE_BG}`,
            borderRadius: RADIUS,
            opacity: on || focus ? 1 : badge && badge !== "empty" ? 0.88 : 0.62,
            display: "flex",
            flexDirection: "column" as const,
            justifyContent: "center",
            alignItems: "flex-start",
            padding: "4px 10px",
            fontWeight: 700,
            color: FG,
            whiteSpace: "nowrap" as const,
            overflow: "hidden",
            fontFamily: FONT,
            fontSize: 13,
            lineHeight: "16px",
            boxShadow: on && focus ? `inset 0 0 0 1px ${FOCUS}` : undefined,
          };
          const body = (
            <>
              {mark ? (
                <span
                  style={{ fontSize: 9, fontWeight: 700, color: "#9a9a9a" }}
                >
                  {mark}
                </span>
              ) : null}
              <span>{node.label}</span>
              {badge ? (
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    color: badge === "empty" ? "#737373" : ACTIVE,
                  }}
                >
                  {badge}
                </span>
              ) : null}
            </>
          );
          if (!onNode) {
            return (
              <div key={node.id} style={box}>
                {body}
              </div>
            );
          }
          return (
            <button
              key={node.id}
              type="button"
              onClick={() => onNode(node.id)}
              onPointerDown={(event) => event.stopPropagation()}
              style={{ ...box, cursor: "pointer", textAlign: "left" }}
            >
              {body}
            </button>
          );
        })}
        {laid.edges.map((edge) => {
          const enabled = enabledEdgeIds.has(edge.id);
          const on = enabled || pickEdgeId === edge.id;
          const focus = edge.tone === "focus";
          return (
            <button
              key={edge.id}
              type="button"
              disabled={!enabled}
              onClick={() => {
                if (!enabled) return;
                onEdge(edge.id);
              }}
              onPointerDown={(event) => event.stopPropagation()}
              style={{
                position: "absolute",
                left: edge.lx,
                top: edge.ly,
                width: edge.lw,
                height: edge.lh,
                border: 0,
                borderRadius: 16,
                background: on
                  ? focus
                    ? FOCUS
                    : ACTIVE
                  : focus
                    ? FOCUS_OFF
                    : PILL_OFF,
                color: FG,
                fontFamily: FONT,
                fontSize: 12,
                fontWeight: 700,
                cursor: enabled ? "pointer" : "default",
                padding: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                lineHeight: 1,
                pointerEvents: enabled ? "auto" : "none",
                opacity: on ? 1 : 0.9,
              }}
            >
              {edge.label}
            </button>
          );
        })}
      </div>
      <div
        style={{
          position: "absolute",
          left: 8,
          bottom: 8,
          display: "flex",
          gap: 4,
          zIndex: 2,
        }}
      >
        {(
          [
            ["−", "меньше"],
            ["+", "больше"],
            ["fit", "вписать"],
          ] as const
        ).map(([label, title]) => (
          <button
            key={label}
            type="button"
            title={title}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => {
              const view = viewRef.current;
              if (label === "fit") {
                if (!view) return;
                const next = fitCamera(
                  { width: view.clientWidth, height: view.clientHeight },
                  laid,
                );
                setZoom(next.zoom);
                setPan(next.pan);
                return;
              }
              const px = (view?.clientWidth ?? 0) / 2;
              const py = (view?.clientHeight ?? 0) / 2;
              const current = zoomRef.current;
              const next = clampZoom(
                label === "+" ? current * 1.2 : current / 1.2,
              );
              const now = panRef.current;
              setZoom(next);
              setPan(
                boundPan(
                  {
                    x: px - ((px - now.x) / current) * next,
                    y: py - ((py - now.y) / current) * next,
                  },
                  next,
                ),
              );
            }}
            style={{
              width: 28,
              height: 28,
              border: 0,
              borderRadius: 4,
              background: "#4a5568",
              color: FG,
              fontFamily: FONT,
              fontSize: label === "fit" ? 10 : 16,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          title="pan · Space или средняя кнопка"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => setHand((value) => !value)}
          style={{
            width: 28,
            height: 28,
            border: 0,
            borderRadius: 4,
            background: hand ? ACTIVE : "#4a5568",
            color: FG,
            fontFamily: FONT,
            fontSize: 14,
            cursor: "pointer",
          }}
        >
          ✋
        </button>
      </div>
    </div>
  );
}
