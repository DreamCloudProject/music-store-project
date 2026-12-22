import {
  evaluateProjection,
  type ProjectionEvaluation,
  type ProjectionMembership,
  type ProjectionRequirement,
  type ProjectionSnapshot,
} from "@/shared/lib";

export interface ProjectionLoad<TData> {
  readonly data: TData;
  /** Только явно подтвержденные каноническим источником ссылки. */
  readonly confirmedReferences?: readonly string[];
  readonly unavailableReferences?: readonly string[];
}

export interface ProjectionRequest<TRow, TData> {
  readonly key: string;
  readonly source?: "prefetch" | "demand";
  readonly requirement: ProjectionRequirement;
  readonly snapshot: () => ProjectionSnapshot<TRow>;
  readonly canonicalReferences?: () => readonly string[];
  readonly loadMembership?: (
    signal: AbortSignal,
  ) => Promise<ProjectionMembership>;
  readonly commitMembership?: (membership: ProjectionMembership) => void;
  readonly hydrate: (
    evaluation: ProjectionEvaluation<TRow>,
    signal: AbortSignal,
  ) => Promise<ProjectionLoad<TData>>;
  readonly commit: (data: TData) => void;
}

export interface ProjectionMeasurement {
  readonly key: string;
  readonly generation: number;
  readonly source: "prefetch" | "demand";
  readonly status: ProjectionEvaluation<unknown>["status"];
  readonly completeness: number;
  readonly timeToReadyMs: number | null;
  readonly canonicalConfirmation: number | null;
  readonly networkLoads: number;
}

/** Создается отдельно для каждого QueryClient; resetSession нужен и при повторном входе тем же именем. */
export function createProjectionCoordinator<TRow, TData>(
  now: () => number = () => performance.now(),
) {
  let generation = 0;
  const flights = new Map<
    string,
    {
      controller: AbortController;
      promise: Promise<ProjectionEvaluation<TRow>>;
      prefetched: boolean;
      consumed: boolean;
    }
  >();
  const readyPrefetches = new Set<string>();
  const measurements: ProjectionMeasurement[] = [];
  let prefetchStarted = 0;
  let prefetchUsed = 0;
  let deduplicated = 0;

  function resetSession() {
    generation += 1;
    for (const flight of flights.values()) flight.controller.abort();
    flights.clear();
    readyPrefetches.clear();
    measurements.length = 0;
    prefetchStarted = 0;
    prefetchUsed = 0;
    deduplicated = 0;
  }

  function ensureProjection(request: ProjectionRequest<TRow, TData>) {
    const source = request.source ?? "demand";
    const key = JSON.stringify([request.key, request.requirement]);
    const existing = flights.get(key);
    if (existing) {
      deduplicated += 1;
      if (source === "demand" && existing.prefetched && !existing.consumed) {
        existing.consumed = true;
      }
      return existing.promise;
    }

    const currentGeneration = generation;
    const controller = new AbortController();
    const startedAt = now();
    if (source === "prefetch") prefetchStarted += 1;
    const flight = {
      controller,
      promise: undefined as unknown as Promise<ProjectionEvaluation<TRow>>,
      prefetched: source === "prefetch",
      consumed: false,
    };
    const assertCurrent = () => {
      controller.signal.throwIfAborted();
      if (currentGeneration !== generation) {
        throw new DOMException("Projection session changed", "AbortError");
      }
    };

    // Микрозадача позволяет зарегистрировать flight до вызова адаптеров.
    flight.promise = Promise.resolve()
      .then(async () => {
        let requirement = request.requirement;
        let networkLoads = 0;
        const unavailable = new Set<string>();
        const confirmed = new Set<string>();
        const evaluate = () => {
          const snapshot = request.snapshot();
          return evaluateProjection(requirement, {
            ...snapshot,
            unavailableReferences: new Set([
              ...(snapshot.unavailableReferences ?? []),
              ...unavailable,
            ]),
          });
        };
        let evaluation: ProjectionEvaluation<TRow>;
        try {
          assertCurrent();
          if (
            requirement.membership.state === "unknown" &&
            request.loadMembership
          ) {
            networkLoads += 1;
            const membership = await request.loadMembership(controller.signal);
            assertCurrent();
            request.commitMembership?.(membership);
            requirement = { ...requirement, membership };
          }
          evaluation = evaluate();
          for (const ref of request.canonicalReferences?.() ?? [])
            confirmed.add(ref);
          if (source === "demand" && readyPrefetches.delete(key)) {
            if (evaluation.status === "ready") prefetchUsed += 1;
          }
          if (evaluation.status === "partial") {
            networkLoads += 1;
            const loaded = await request.hydrate(evaluation, controller.signal);
            assertCurrent();
            request.commit(loaded.data);
            for (const ref of loaded.confirmedReferences ?? [])
              confirmed.add(ref);
            for (const ref of loaded.unavailableReferences ?? []) {
              if (confirmed.has(ref)) unavailable.add(ref);
            }
            evaluation = evaluate();
          }
        } catch (error) {
          assertCurrent();
          const reason = error instanceof Error ? error.message : String(error);
          requirement =
            requirement.membership.state === "unknown"
              ? { ...requirement, membership: { state: "blocked", reason } }
              : { ...requirement, blockedReason: reason };
          evaluation = evaluate();
        }

        assertCurrent();
        if (
          flight.prefetched &&
          flight.consumed &&
          evaluation.status === "ready"
        ) {
          prefetchUsed += 1;
        }
        measurements.push({
          key: request.key,
          generation: currentGeneration,
          source,
          status: evaluation.status,
          completeness: evaluation.completeness,
          timeToReadyMs:
            evaluation.status === "ready" ? now() - startedAt : null,
          canonicalConfirmation: evaluation.membershipComplete
            ? evaluation.requiredReferences.length === 0
              ? null
              : evaluation.requiredReferences.filter((ref) =>
                  confirmed.has(ref),
                ).length / evaluation.requiredReferences.length
            : null,
          networkLoads,
        });
        if (measurements.length > 100) measurements.shift();
        if (
          flight.prefetched &&
          !flight.consumed &&
          evaluation.status === "ready"
        ) {
          readyPrefetches.add(key);
        }
        return evaluation;
      })
      .finally(() => {
        if (flights.get(key) === flight) flights.delete(key);
      });
    flights.set(key, flight);
    return flight.promise;
  }

  return {
    ensureProjection,
    resetSession,
    getTelemetry: () => ({
      generation,
      inFlight: flights.size,
      deduplicated,
      prefetchStarted,
      prefetchUsed,
      prefetchEfficiency: prefetchStarted
        ? prefetchUsed / prefetchStarted
        : null,
      measurements: [...measurements],
    }),
  };
}
