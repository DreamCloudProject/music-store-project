import { describe, expect, it } from "vitest";

import {
  cacheDraftExamples,
  draftExamplesOf,
  exampleOfLink,
} from "../../ui/cache-draft-examples";
import type { CacheExampleNode } from "../../ui/cache-draft-examples";
import { cacheCells } from "../../ui/cache-graph-model";

const statuses = ["ok", "shimmer", "skeleton"] as const;
const gates = ["keep", "drop", "upsert"] as const;

function collectNodes(nodes: readonly CacheExampleNode[]): CacheExampleNode[] {
  return nodes.flatMap((node) => [node, ...collectNodes(node.children ?? [])]);
}

function walk(
  nodes: readonly CacheExampleNode[],
  check: (node: CacheExampleNode) => void,
) {
  for (const node of collectNodes(nodes)) {
    check(node);
  }
}

describe("cache-draft-examples", () => {
  it("примеры ссылаются на известные ячейки с заполненными полями", () => {
    const cellIds = new Set(cacheCells.map((cell) => cell.id));
    const exampleIds = new Set(cacheDraftExamples.map((row) => row.id));
    expect(exampleIds.size).toBe(cacheDraftExamples.length);
    for (const example of cacheDraftExamples) {
      expect(cellIds.has(example.from.cell)).toBe(true);
      expect(cellIds.has(example.to.cell)).toBe(true);
      expect(example.title.length).toBeGreaterThan(0);
      expect(example.fields.length).toBeGreaterThan(0);
      for (const field of example.fields) {
        expect(field.title.length).toBeGreaterThan(0);
        expect(field.leftHeads.length).toBeGreaterThan(0);
        expect(field.rightHeads.length).toBeGreaterThan(0);
        expect(field.left.length).toBeGreaterThan(0);
        expect(field.right.length).toBeGreaterThan(0);
        if (field.mid) {
          expect(field.midHeads).toBeDefined();
          expect(field.midHeads?.length).toBeGreaterThan(0);
          expect(field.mid.length).toBeGreaterThan(0);
        }
        if (field.join) {
          expect(["cap", "cup"]).toContain(field.join);
        }
      }
    }
  });

  it("значения узлов согласованы: ok ⇒ значение задано", () => {
    for (const example of cacheDraftExamples) {
      for (const field of example.fields) {
        for (const side of [field.left, field.mid ?? [], field.right]) {
          walk(side, (node) => {
            expect(statuses).toContain(node.id.status);
            expect(statuses).toContain(node.name.status);
            if (node.id.status !== "skeleton") {
              expect(node.id.value).not.toBeNull();
            }
            if (node.name.status !== "skeleton") {
              expect(node.name.value).not.toBeNull();
            }
            if (node.gate) {
              expect(gates).toContain(node.gate);
            }
          });
        }
      }
    }
  });

  it("exampleOfLink находит пример по id ребра", () => {
    expect(exampleOfLink("list-indexes-post")?.id).toBe("list-indexes-post");
    expect(exampleOfLink("indexes-list-draft")?.id).toBe("indexes-list-draft");
    expect(exampleOfLink("нет-такого")).toBeUndefined();
  });

  it("draftExamplesOf возвращает примеры, касающиеся ячейки", () => {
    for (const cell of cacheCells) {
      const examples = draftExamplesOf(cell.id);
      for (const example of examples) {
        expect([example.from.cell, example.to.cell]).toContain(cell.id);
      }
      expect(examples).toEqual(
        cacheDraftExamples.filter(
          (row) => row.from.cell === cell.id || row.to.cell === cell.id,
        ),
      );
    }
  });
});
