import { cn } from "@/shared/lib";

import { FieldPair } from "../ui/QueryCacheDraftExample";
import {
  operationCategoryOf,
  operationToneClass,
  operationToneLabel,
} from "../ui/operation-informer-model";
import { type OperationExample } from "../ui/operation-examples";

/**
 * Информер операций: тот же визуал таблиц, что у деталей атласа,
 * но привязка к типу операции (EdgeKind), а не к конкретному ребру.
 */
export function OperationInformer({ example }: { example: OperationExample }) {
  const category = operationCategoryOf(example.kind);
  return (
    <div className="mt-1.5 border border-[#2a2a2a] bg-[#141414] px-1.5 py-1">
      <div className="flex items-baseline justify-between gap-2">
        <p className="font-mono text-[8px] leading-3 tracking-wide text-[#737373]">
          {example.title}
        </p>
        <span
          className={cn(
            "shrink-0 font-mono text-[8px] uppercase tracking-wide",
            operationToneClass[category.tone],
          )}
        >
          {operationToneLabel[category.tone]}
        </span>
      </div>
      <p className="mt-0.5 text-[11px] leading-4 text-[#a3a3a3]">
        {category.description}
      </p>
      <p className="mt-0.5 font-mono text-[9px] leading-3 text-[#555]">
        визуал · {category.pattern}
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
