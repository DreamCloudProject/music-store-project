import { describe, expect, it } from "vitest";

import { evaluateProjection } from "../../lib";

interface FakeRow {
  readonly id: string;
  readonly title: string;
}

const rowA: FakeRow = { id: "id-1", title: "Alpha" };
const rowB: FakeRow = { id: "id-2", title: "Beta" };
const rowC: FakeRow = { id: "id-3", title: "Gamma" };

describe("evaluateProjection", () => {
  it("keeps unknown membership as unknown-membership rather than empty ready", () => {
    const result = evaluateProjection<FakeRow>(
      {
        kind: "direct-ids",
        membership: { state: "unknown" },
      },
      { bodiesById: { "id-1": rowA } },
    );

    expect(result.status).toBe("unknown-membership");
    expect(result.membershipComplete).toBe(false);
    expect(result.completeness).toBe(0);
    expect(result.rows).toEqual([]);
    expect(result.requiredReferences).toEqual([]);
  });

  it("reports blocked when membership failed and never turns error into empty ready", () => {
    const result = evaluateProjection<FakeRow>(
      {
        kind: "direct-ids",
        membership: { state: "blocked", reason: "favorites-http-500" },
      },
      { bodiesById: {} },
    );

    expect(result.status).toBe("blocked");
    expect(result.membershipComplete).toBe(false);
    expect(result.completeness).toBe(0);
    expect(result.blockedReason).toBe("favorites-http-500");
    expect(result.rows).toEqual([]);
  });

  it("returns ready with completeness 1 for an empty known membership", () => {
    const result = evaluateProjection<FakeRow>(
      {
        kind: "direct-ids",
        membership: { state: "known", references: ["", "   "] },
      },
      { bodiesById: {} },
    );

    expect(result.status).toBe("ready");
    expect(result.membershipComplete).toBe(true);
    expect(result.completeness).toBe(1);
    expect(result.rows).toEqual([]);
    expect(result.requiredReferences).toEqual([]);
  });

  it("evaluates direct-ids in membership order, deduplicates ids, and detects missing bodies as partial", () => {
    const result = evaluateProjection<FakeRow>(
      {
        kind: "direct-ids",
        membership: {
          state: "known",
          references: [" id-2 ", "id-1", "id-2", "id-3"],
        },
      },
      {
        bodiesById: {
          "id-1": rowA,
          "id-2": rowB,
        },
      },
    );

    expect(result.status).toBe("partial");
    expect(result.membershipComplete).toBe(true);
    expect(result.requiredReferences).toEqual(["id-2", "id-1", "id-3"]);
    expect(result.rows).toEqual([rowB, rowA]);
    expect(result.missingBodies).toEqual(["id-3"]);
    expect(result.missingReferences).toEqual([]);
    expect(result.completeness).toBeCloseTo(2 / 3);
  });

  it("reports blocked when hydration fails while gaps still remain", () => {
    const result = evaluateProjection<FakeRow>(
      {
        kind: "direct-ids",
        membership: { state: "known", references: ["id-1", "id-2"] },
        blockedReason: "tracks-by-id-network-error",
      },
      {
        bodiesById: { "id-1": rowA },
      },
    );

    expect(result.status).toBe("blocked");
    expect(result.blockedReason).toBe("tracks-by-id-network-error");
    expect(result.rows).toEqual([rowA]);
    expect(result.missingBodies).toEqual(["id-2"]);
    expect(result.completeness).toBe(0.5);
  });

  it("ignores stale blockedReason if all required bodies are already present", () => {
    const result = evaluateProjection<FakeRow>(
      {
        kind: "direct-ids",
        membership: { state: "known", references: ["id-1"] },
        blockedReason: "previous-transient-error",
      },
      {
        bodiesById: { "id-1": rowA },
      },
    );

    expect(result.status).toBe("ready");
    expect(result.completeness).toBe(1);
    expect(result.rows).toEqual([rowA]);
    expect(result.blockedReason).toBeUndefined();
  });

  it("separates missingReferences and missingBodies for sku-references", () => {
    const result = evaluateProjection<FakeRow>(
      {
        kind: "sku-references",
        membership: {
          state: "known",
          references: ["sku-1", "sku-2", "sku-3"],
        },
      },
      {
        idByReference: {
          "sku-1": "id-1",
          "sku-2": "id-2",
        },
        bodiesById: {
          "id-1": rowA,
        },
      },
    );

    expect(result.status).toBe("partial");
    expect(result.rows).toEqual([rowA]);
    expect(result.missingReferences).toEqual(["sku-3"]);
    expect(result.missingBodies).toEqual(["id-2"]);
    expect(result.completeness).toBeCloseTo(1 / 3);
  });

  it("treats canonically confirmed unavailable references and resolved ids as closed slots", () => {
    const result = evaluateProjection<FakeRow>(
      {
        kind: "sku-references",
        membership: {
          state: "known",
          references: ["sku-1", "sku-removed", "sku-unpublished"],
        },
      },
      {
        idByReference: {
          "sku-1": "id-1",
          "sku-unpublished": "id-unpublished",
        },
        bodiesById: {
          "id-1": rowA,
        },
        unavailableReferences: new Set(["sku-removed", "id-unpublished"]),
      },
    );

    expect(result.status).toBe("ready");
    expect(result.completeness).toBe(1);
    expect(result.rows).toEqual([rowA]);
    expect(result.unavailable).toEqual(["sku-removed", "sku-unpublished"]);
    expect(result.missingReferences).toEqual([]);
    expect(result.missingBodies).toEqual([]);
  });

  it("evaluates completeness strictly within requiredWindow for sliced projections", () => {
    const result = evaluateProjection<FakeRow>(
      {
        kind: "sku-references",
        membership: {
          state: "known",
          references: ["sku-1", "sku-2", "sku-3", "sku-4"],
        },
        requiredWindow: 2,
      },
      {
        idByReference: {
          "sku-1": "id-1",
          "sku-2": "id-2",
        },
        bodiesById: {
          "id-1": rowA,
          "id-2": rowB,
          "id-3": rowC,
        },
      },
    );

    expect(result.status).toBe("ready");
    expect(result.completeness).toBe(1);
    expect(result.requiredReferences).toEqual(["sku-1", "sku-2"]);
    expect(result.rows).toEqual([rowA, rowB]);
    expect(result.missingReferences).toEqual([]);
  });
});
