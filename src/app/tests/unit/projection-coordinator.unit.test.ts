import { describe, expect, it, vi } from "vitest";

import type { ProjectionEvaluation, ProjectionMembership } from "@/shared/lib";

import {
  createProjectionCoordinator,
  type ProjectionLoad,
  type ProjectionRequest,
} from "../../projection/projection-coordinator";

type Row = { id: string };

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

function fixture(references = ["a", "b"]) {
  const bodies: Record<string, Row> = {};
  const hydrate = vi.fn(
    async (
      _evaluation: ProjectionEvaluation<Row>,
      _signal: AbortSignal,
    ): Promise<ProjectionLoad<Row[]>> => ({ data: [] }),
  );
  const commit = vi.fn((rows: Row[]) => {
    for (const row of rows) bodies[row.id] = row;
  });
  const request: ProjectionRequest<Row, Row[]> = {
    key: "favorites",
    requirement: {
      kind: "direct-ids",
      membership: { state: "known", references },
    },
    snapshot: () => ({ bodiesById: bodies }),
    hydrate,
    commit,
  };
  return { bodies, hydrate, commit, request };
}

describe("projection coordinator", () => {
  it("дедуплицирует одинаковые требования и перепроверяет кеш после commit", async () => {
    const coordinator = createProjectionCoordinator<Row, Row[]>();
    const { request, hydrate, commit } = fixture();
    hydrate.mockResolvedValue({ data: [{ id: "b" }, { id: "a" }] });
    const first = coordinator.ensureProjection(request);
    expect(coordinator.ensureProjection(request)).toBe(first);
    expect(await first).toMatchObject({
      status: "ready",
      rows: [{ id: "a" }, { id: "b" }],
    });
    expect(hydrate).toHaveBeenCalledTimes(1);
    expect(commit).toHaveBeenCalledTimes(1);
    expect(coordinator.getTelemetry()).toMatchObject({
      inFlight: 0,
      deduplicated: 1,
    });
  });

  it("не объединяет разные окна и составы одного ключа", async () => {
    const coordinator = createProjectionCoordinator<Row, Row[]>();
    const { request, hydrate } = fixture();
    await Promise.all([
      coordinator.ensureProjection(request),
      coordinator.ensureProjection({
        ...request,
        requirement: { ...request.requirement, requiredWindow: 1 },
      }),
      coordinator.ensureProjection({
        ...request,
        requirement: {
          kind: "direct-ids",
          membership: { state: "known", references: ["c"] },
        },
      }),
    ]);
    expect(hydrate).toHaveBeenCalledTimes(3);
  });

  it("не считает частичный успешный ответ подтверждением удаления", async () => {
    const coordinator = createProjectionCoordinator<Row, Row[]>();
    const { request, hydrate } = fixture();
    hydrate.mockResolvedValue({
      data: [{ id: "a" }],
      unavailableReferences: ["b"],
    });
    expect(await coordinator.ensureProjection(request)).toMatchObject({
      status: "partial",
      completeness: 0.5,
      missingBodies: ["b"],
      unavailable: [],
    });
  });

  it("принимает только явно подтвержденные unavailable", async () => {
    const coordinator = createProjectionCoordinator<Row, Row[]>();
    const { request, hydrate } = fixture();
    hydrate.mockResolvedValue({
      data: [{ id: "a" }],
      confirmedReferences: ["a", "b"],
      unavailableReferences: ["b"],
    });
    expect(await coordinator.ensureProjection(request)).toMatchObject({
      status: "ready",
      unavailable: ["b"],
    });
    expect(
      coordinator.getTelemetry().measurements[0]?.canonicalConfirmation,
    ).toBe(1);
  });

  it("загружает неизвестный состав до тел и не путает его с пустым", async () => {
    const coordinator = createProjectionCoordinator<Row, Row[]>();
    const { request, hydrate } = fixture();
    const membership = deferred<ProjectionMembership>();
    const commitMembership = vi.fn();
    const pending = coordinator.ensureProjection({
      ...request,
      requirement: { kind: "direct-ids", membership: { state: "unknown" } },
      loadMembership: () => membership.promise,
      commitMembership,
    });
    await Promise.resolve();
    expect(hydrate).not.toHaveBeenCalled();
    membership.resolve({ state: "known", references: [] });
    expect(await pending).toMatchObject({
      status: "ready",
      membershipComplete: true,
      rows: [],
    });
    expect(commitMembership).toHaveBeenCalledWith({
      state: "known",
      references: [],
    });
    expect(hydrate).not.toHaveBeenCalled();
  });

  it("сохраняет unknown без загрузчика и blocked при ошибке состава", async () => {
    const coordinator = createProjectionCoordinator<Row, Row[]>();
    const { request, hydrate } = fixture();
    const unknown = {
      ...request,
      requirement: { kind: "direct-ids", membership: { state: "unknown" } },
    } as const;
    expect(await coordinator.ensureProjection(unknown)).toMatchObject({
      status: "unknown-membership",
      completeness: 0,
    });
    expect(
      await coordinator.ensureProjection({
        ...unknown,
        loadMembership: async () => {
          throw new Error("membership failed");
        },
      }),
    ).toMatchObject({ status: "blocked", blockedReason: "membership failed" });
    expect(hydrate).not.toHaveBeenCalled();
  });

  it("не превращает ошибку гидратации в пустую готовность и позволяет повтор", async () => {
    const coordinator = createProjectionCoordinator<Row, Row[]>();
    const { request, hydrate } = fixture();
    hydrate.mockRejectedValueOnce(new Error("offline"));
    expect(await coordinator.ensureProjection(request)).toMatchObject({
      status: "blocked",
      blockedReason: "offline",
    });
    hydrate.mockResolvedValueOnce({ data: [{ id: "a" }, { id: "b" }] });
    expect(await coordinator.ensureProjection(request)).toMatchObject({
      status: "ready",
    });
  });

  it("отменяет поздний commit после смены поколения, даже при том же ключе", async () => {
    const coordinator = createProjectionCoordinator<Row, Row[]>();
    const { request, hydrate, commit } = fixture();
    const response = deferred<ProjectionLoad<Row[]>>();
    hydrate.mockReturnValueOnce(response.promise);
    const old = coordinator.ensureProjection(request);
    const aborted = expect(old).rejects.toMatchObject({ name: "AbortError" });
    await Promise.resolve();
    const signal = hydrate.mock.calls[0]?.[1];
    coordinator.resetSession();
    expect(signal?.aborted).toBe(true);
    const current = coordinator.ensureProjection(request);
    response.resolve({ data: [{ id: "a" }] });
    await aborted;
    await current;
    expect(commit).toHaveBeenCalledTimes(1);
    expect(commit).toHaveBeenCalledWith([]);
    expect(coordinator.getTelemetry().measurements).toHaveLength(1);
    expect(coordinator.getTelemetry().generation).toBe(1);
  });

  it("не записывает состав старой сессии", async () => {
    const coordinator = createProjectionCoordinator<Row, Row[]>();
    const { request, commit } = fixture();
    const membership = deferred<ProjectionMembership>();
    const commitMembership = vi.fn();
    const old = coordinator.ensureProjection({
      ...request,
      requirement: { kind: "direct-ids", membership: { state: "unknown" } },
      loadMembership: () => membership.promise,
      commitMembership,
    });
    const aborted = expect(old).rejects.toMatchObject({ name: "AbortError" });
    await Promise.resolve();
    coordinator.resetSession();
    membership.resolve({ state: "known", references: ["a"] });
    await aborted;
    expect(commitMembership).not.toHaveBeenCalled();
    expect(commit).not.toHaveBeenCalled();
  });

  it("считает время до ready отдельно от полноты и использования prefetch", async () => {
    let clock = 0;
    const coordinator = createProjectionCoordinator<Row, Row[]>(() => clock);
    const { request, hydrate } = fixture();
    hydrate.mockImplementation(async () => {
      clock = 25;
      return { data: [{ id: "a" }, { id: "b" }] };
    });
    await coordinator.ensureProjection({ ...request, source: "prefetch" });
    expect(coordinator.getTelemetry()).toMatchObject({
      prefetchStarted: 1,
      prefetchUsed: 0,
      prefetchEfficiency: 0,
    });
    await coordinator.ensureProjection(request);
    await coordinator.ensureProjection(request);
    expect(hydrate).toHaveBeenCalledTimes(1);
    expect(coordinator.getTelemetry()).toMatchObject({
      prefetchUsed: 1,
      prefetchEfficiency: 1,
    });
    expect(coordinator.getTelemetry().measurements[0]).toMatchObject({
      completeness: 1,
      timeToReadyMs: 25,
      canonicalConfirmation: 0,
      networkLoads: 1,
    });
  });

  it("учитывает demand, присоединившийся к активному prefetch, один раз", async () => {
    const coordinator = createProjectionCoordinator<Row, Row[]>();
    const { request, hydrate } = fixture();
    hydrate.mockResolvedValue({ data: [{ id: "a" }, { id: "b" }] });
    const pending = coordinator.ensureProjection({
      ...request,
      source: "prefetch",
    });
    expect(coordinator.ensureProjection(request)).toBe(pending);
    expect(coordinator.ensureProjection(request)).toBe(pending);
    await pending;
    expect(coordinator.getTelemetry()).toMatchObject({
      prefetchStarted: 1,
      prefetchUsed: 1,
      deduplicated: 2,
    });
  });
});
