import { describe, expect, it } from "vitest";

import type { EdgeKind } from "../../ui/dsm-model";
import { edges } from "../../ui/dsm-model";
import {
  operationCategories,
  operationCategoryOf,
  operationToneClass,
  operationToneLabel,
} from "../../ui/operation-informer-model";
import {
  operationExampleOf,
  operationExamples,
} from "../../ui/operation-examples";
import type { CacheExampleNode } from "../../ui/cache-draft-examples";

const edgeKinds = new Set(edges.map((edge) => edge.kind)) as Set<EdgeKind>;
const tones = ["write", "read", "route"] as const;

function walk(
  nodes: readonly CacheExampleNode[],
  check: (node: CacheExampleNode) => void,
) {
  for (const node of nodes) {
    check(node);
    walk(node.children ?? [], check);
  }
}

describe("operation-informer-model", () => {
  it("категория на каждый вид ребра", () => {
    expect(new Set(operationCategories.map((row) => row.kind))).toEqual(
      edgeKinds,
    );
    for (const category of operationCategories) {
      expect(tones).toContain(category.tone);
      expect(operationToneLabel[category.tone].length).toBeGreaterThan(0);
      expect(operationToneClass[category.tone].length).toBeGreaterThan(0);
      expect(category.title.length).toBeGreaterThan(0);
      expect(category.description.length).toBeGreaterThan(0);
      expect(category.pattern.length).toBeGreaterThan(0);
      expect(operationCategoryOf(category.kind)).toEqual(category);
    }
  });
});

describe("operation-examples", () => {
  it("визуал на каждый вид ребра, уникальные kind", () => {
    expect(new Set(operationExamples.map((row) => row.kind))).toEqual(
      edgeKinds,
    );
    for (const example of operationExamples) {
      expect(example.title.length).toBeGreaterThan(0);
      expect(example.from.caption.length).toBeGreaterThan(0);
      expect(example.to.caption.length).toBeGreaterThan(0);
      expect(example.fields.length).toBeGreaterThan(0);
    }
  });

  it("operationExampleOf находит по kind и не находит чужое", () => {
    expect(operationExampleOf("upsert")?.kind).toBe("upsert");
    expect(operationExampleOf("placeholder")?.kind).toBe("placeholder");
    expect(operationExampleOf("нет-такого" as EdgeKind)).toBeUndefined();
  });

  it("таблицы примеров согласованы", () => {
    for (const example of operationExamples) {
      for (const field of example.fields) {
        expect(field.leftHeads.length).toBeGreaterThan(0);
        expect(field.rightHeads.length).toBeGreaterThan(0);
        expect(field.left.length).toBeGreaterThan(0);
        expect(field.right.length).toBeGreaterThan(0);
        if (field.mid) {
          expect(field.midHeads).toBeDefined();
        }
        for (const side of [field.left, field.mid ?? [], field.right]) {
          walk(side, (node) => {
            expect(["ok", "shimmer", "skeleton"]).toContain(node.id.status);
            expect(["ok", "shimmer", "skeleton"]).toContain(node.name.status);
            if (node.gate) {
              expect(["keep", "drop", "upsert"]).toContain(node.gate);
            }
          });
        }
      }
    }
  });
});
