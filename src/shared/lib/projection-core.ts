export type ProjectionStatus =
  | "unknown-membership"
  | "partial"
  | "ready"
  | "blocked";

export type ProjectionMembership =
  | { readonly state: "unknown" }
  | { readonly state: "blocked"; readonly reason?: string }
  | { readonly state: "known"; readonly references: readonly string[] };

export interface ProjectionRequirement {
  readonly kind: "direct-ids" | "sku-references";
  readonly membership: ProjectionMembership;
  /** Первая видимая страница для срезных проекций (например, плейлиста); отсутствие — весь состав. */
  readonly requiredWindow?: number;
  /** Явный сбой гидратации карточек: ошибка не превращается в пустую готовость. */
  readonly blockedReason?: string;
}

export interface ProjectionSnapshot<TRow> {
  readonly bodiesById: Readonly<Record<string, TRow | undefined>>;
  readonly idByReference?: Readonly<Record<string, string | undefined>>;
  /** Ссылки или id, по которым канонический источник подтвердил отсутствие карточки (удалён / не опубликован). */
  readonly unavailableReferences?: ReadonlySet<string>;
}

export interface ProjectionEvaluation<TRow> {
  readonly rows: readonly TRow[];
  readonly requiredReferences: readonly string[];
  readonly missingReferences: readonly string[];
  readonly missingBodies: readonly string[];
  readonly unavailable: readonly string[];
  readonly membershipComplete: boolean;
  readonly completeness: number;
  readonly status: ProjectionStatus;
  readonly blockedReason?: string;
}

function uniqueOrdered(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of values) {
    const trimmed = raw.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}

/**
 * Чистое вычисление проекции без привязки к UI, роутеру, сторам и HTTP:
 * 1) неизвестный состав никогда не считается пустым (`unknown-membership`);
 * 2) ошибка состава или догрузки переводит проекцию в `blocked`, а не в пустой `ready`;
 * 3) частичный ответ оставляет `partial`, пока каждый элемент окна либо собран из `bodiesById`,
 *    либо канонически помечен в `unavailableReferences`.
 */
export function evaluateProjection<TRow>(
  requirement: ProjectionRequirement,
  snapshot: ProjectionSnapshot<TRow>,
): ProjectionEvaluation<TRow> {
  const { membership } = requirement;

  if (membership.state === "blocked") {
    return {
      rows: [],
      requiredReferences: [],
      missingReferences: [],
      missingBodies: [],
      unavailable: [],
      membershipComplete: false,
      completeness: 0,
      status: "blocked",
      blockedReason: membership.reason ?? requirement.blockedReason,
    };
  }

  if (membership.state === "unknown") {
    return {
      rows: [],
      requiredReferences: [],
      missingReferences: [],
      missingBodies: [],
      unavailable: [],
      membershipComplete: false,
      completeness: 0,
      status: "unknown-membership",
    };
  }

  const normalized = uniqueOrdered(membership.references);
  const windowSize =
    requirement.requiredWindow != null && requirement.requiredWindow >= 0
      ? requirement.requiredWindow
      : normalized.length;
  const requiredReferences = normalized.slice(0, windowSize);
  const unavailableSet = snapshot.unavailableReferences;

  const rows: TRow[] = [];
  const missingReferences: string[] = [];
  const missingBodies: string[] = [];
  const unavailable: string[] = [];

  for (const ref of requiredReferences) {
    if (unavailableSet?.has(ref)) {
      unavailable.push(ref);
      continue;
    }

    if (requirement.kind === "direct-ids") {
      const body = snapshot.bodiesById[ref];
      if (body !== undefined) {
        rows.push(body);
      } else {
        missingBodies.push(ref);
      }
      continue;
    }

    const resolvedId = snapshot.idByReference?.[ref];
    if (!resolvedId) {
      missingReferences.push(ref);
      continue;
    }
    if (unavailableSet?.has(resolvedId)) {
      unavailable.push(ref);
      continue;
    }
    const body = snapshot.bodiesById[resolvedId];
    if (body !== undefined) {
      rows.push(body);
    } else {
      missingBodies.push(resolvedId);
    }
  }

  const resolvedCount = rows.length + unavailable.length;
  const completeness =
    requiredReferences.length === 0
      ? 1
      : resolvedCount / requiredReferences.length;
  const hasGaps = missingReferences.length > 0 || missingBodies.length > 0;

  if (requirement.blockedReason && hasGaps) {
    return {
      rows,
      requiredReferences,
      missingReferences,
      missingBodies,
      unavailable,
      membershipComplete: true,
      completeness,
      status: "blocked",
      blockedReason: requirement.blockedReason,
    };
  }

  return {
    rows,
    requiredReferences,
    missingReferences,
    missingBodies,
    unavailable,
    membershipComplete: true,
    completeness,
    status: hasGaps ? "partial" : "ready",
  };
}
