import { cn } from "@/shared/lib";
import { Skeleton } from "@/shared/ui/skeleton";
import { StaleRefetchText } from "@/shared/ui/stale-refetch-text";

import {
  type CacheDraftExample,
  type CacheExampleField,
  type CacheExampleNode,
  type CacheExampleValue,
} from "../ui/cache-graph-model";

function ExampleValue({ cell }: { cell: CacheExampleValue }) {
  if (cell.status === "skeleton") {
    return (
      <Skeleton
        className="h-[9px] w-[4.25rem] max-w-full rounded-sm"
        aria-label="нет данных"
      />
    );
  }
  if (cell.value == null || cell.value === "") {
    return <span className="text-[#555]">—</span>;
  }
  if (cell.status === "shimmer") {
    return (
      <StaleRefetchText
        active
        title={cell.value}
        className="block max-w-full truncate font-mono text-[9px] leading-3 text-[#9a9a9a]"
      >
        {cell.value}
      </StaleRefetchText>
    );
  }
  return (
    <span
      title={cell.value}
      className="block max-w-full truncate font-mono text-[9px] leading-3 text-[#b0b0b0]"
    >
      {cell.value}
    </span>
  );
}

function expandIndexRows(nodes: readonly CacheExampleNode[]) {
  return nodes.flatMap((parent) =>
    (parent.children ?? []).map((child, index, kids) => ({
      group: parent.id,
      span: index === 0 ? kids.length : 0,
      gate: child.gate ?? parent.gate,
      id: child.id,
      name: child.name,
      extra: child.extra,
    })),
  );
}

function ExampleTable({
  caption,
  heads,
  seqHeads,
  accentHeads,
  nodes,
}: {
  caption: string;
  heads: readonly string[];
  seqHeads?: readonly string[];
  accentHeads?: readonly string[];
  nodes: readonly CacheExampleNode[];
}) {
  const grouped = nodes.some((node) => node.children);
  const ordered = new Set(seqHeads ?? []);
  const accent = new Set(accentHeads ?? []);
  const rows = grouped
    ? expandIndexRows(nodes)
    : nodes.map((node) => ({
        group: null,
        span: 0,
        gate: node.gate,
        id: node.id,
        name: node.name,
        extra: node.extra,
      }));
  const showExtra = !grouped && rows.some((row) => row.extra);
  const cellsFor = (row: (typeof rows)[number]) =>
    grouped
      ? ([
          ...(row.span ? ([["group", row.group]] as const) : []),
          ["id", row.id],
          ["name", row.name],
        ] as const)
      : ([
          ["id", row.id],
          ["name", row.name],
          ...(showExtra ? ([["extra", row.extra]] as const) : []),
        ] as const);
  return (
    <div className="w-max max-w-full">
      <p className="mb-0.5 text-center font-mono text-[8px] tracking-wide text-[#6b8aa3] uppercase">
        {caption}
      </p>
      <table className="w-max max-w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-[#333] font-mono text-[8px] leading-3 text-[#737373]">
            {heads.map((head, index) => (
              <th
                key={head}
                title={
                  ordered.has(head)
                    ? `${head} · seq`
                    : accent.has(head)
                      ? `${head} · GROUP BY`
                      : head
                }
                className={cn(
                  "h-4 max-w-0 overflow-hidden py-0 font-medium",
                  index < heads.length - 1 && "pr-2",
                  accent.has(head) && "bg-[#1a2e22] text-[#86efac]",
                )}
              >
                <span className="block truncate">
                  {head}
                  {ordered.has(head) ? (
                    <span
                      className="ml-0.5 text-[10px] font-semibold text-[#86efac]"
                      aria-hidden
                    >
                      ↓
                    </span>
                  ) : null}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              key={`${row.group?.value ?? "flat"}-${row.id.value ?? "hole"}-${index}`}
              title={
                row.gate === "keep"
                  ? "в черновик"
                  : row.gate === "drop"
                    ? "∉ placeholder"
                    : row.gate === "upsert"
                      ? "overwrite persist того же ключа"
                      : undefined
              }
              className={
                row.gate === "keep"
                  ? "border-b border-[#2a2a2a] bg-[#14301c] last:border-b-0"
                  : row.gate === "drop"
                    ? "border-b border-[#2a2a2a] bg-[#2a1414] last:border-b-0"
                    : row.gate === "upsert"
                      ? "border-b border-[#2a2a2a] bg-[#3d3218] last:border-b-0"
                      : "border-b border-[#2a2a2a] last:border-b-0"
              }
            >
              {cellsFor(row).map(([slot, cell], cellIndex, cells) => {
                const head = grouped
                  ? heads[slot === "group" ? 0 : slot === "id" ? 1 : 2]
                  : heads[cellIndex];
                return (
                  <td
                    key={slot}
                    rowSpan={slot === "group" ? row.span : undefined}
                    className={cn(
                      "max-w-[4.25rem] overflow-hidden py-0 align-middle",
                      slot !== "group" && "h-4",
                      slot === "group" && "align-middle",
                      cellIndex < cells.length - 1 && "pr-2",
                      accent.has(head) && "bg-[#1a2e22]",
                    )}
                  >
                    <ExampleValue
                      cell={cell ?? { value: null, status: "skeleton" }}
                    />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function JoinMark({ join }: { join: "cap" | "cup" }) {
  return (
    <span
      className="shrink-0 font-mono text-[16px] leading-none text-[#86efac]"
      title={join === "cap" ? "гидратация · id ∩ тело" : "объединение"}
    >
      {join === "cap" ? "∩" : "∪"}
    </span>
  );
}

export function FieldPair({
  field,
  from,
  to,
  tone,
}: {
  field: CacheExampleField;
  from: string;
  to: string;
  tone?: "write";
}) {
  return (
    <div>
      <p className="mb-0.5 text-center font-mono text-[8px] tracking-wide text-[#8eb4c9]">
        {field.title}
      </p>
      <div className="flex items-center justify-center gap-3">
        <ExampleTable
          caption={from}
          heads={field.leftHeads}
          seqHeads={field.seqHeads}
          accentHeads={field.accentHeads}
          nodes={field.left}
        />
        {field.mid && field.midHeads ? (
          <>
            <JoinMark join={field.join ?? "cap"} />
            <ExampleTable
              caption="TrackById"
              heads={field.midHeads}
              seqHeads={field.seqHeads}
              accentHeads={field.accentHeads}
              nodes={field.mid}
            />
          </>
        ) : null}
        <span
          className={
            tone === "write"
              ? "shrink-0 font-mono text-[16px] leading-none text-[#f59e0b]"
              : "shrink-0 font-mono text-[16px] leading-none text-[#7dd3fc]"
          }
          aria-hidden
        >
          →
        </span>
        <ExampleTable
          caption={to}
          heads={field.rightHeads}
          seqHeads={field.seqHeads}
          accentHeads={field.accentHeads}
          nodes={field.right}
        />
      </div>
    </div>
  );
}

export function DraftStepInformer({ example }: { example: CacheDraftExample }) {
  return (
    <div className="mt-1.5 border border-[#2a2a2a] bg-[#141414] px-1.5 py-1">
      <p className="font-mono text-[8px] leading-3 tracking-wide text-[#737373]">
        {example.title}
      </p>
      <div className="mt-1 flex flex-col gap-1.5">
        {example.fields.map((field) => (
          <FieldPair
            key={field.key}
            field={field}
            from={example.from.caption}
            to={example.to.caption}
            tone={example.tone}
          />
        ))}
      </div>
    </div>
  );
}
