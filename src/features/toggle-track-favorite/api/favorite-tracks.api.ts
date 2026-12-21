import { z } from "zod";

import { apiFetch } from "@/features/auth/@x/toggle-track-favorite";

function beanRequestUrl() {
  return new URL(
    `${String(import.meta.env.VITE_API_BASE_URL).replace(/\/$/, "")}/bean/request`,
    location.origin,
  );
}

async function postSellerFavorite(
  functionName: string,
  sellerSkuId?: string,
): Promise<unknown> {
  const response = await apiFetch(beanRequestUrl(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Site-Context": "site",
      "Lang-Context": "ru",
    },
    body: JSON.stringify({
      beanId: "sellerRegistrationServiceImpl",
      scope: "PROTOTYPE",
      functionName,
      args: sellerSkuId == null ? [] : [{ "0": sellerSkuId }],
    }),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `HTTP ${response.status}`);
  }
  const text = await response.text();
  if (!text.trim()) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error("Invalid JSON in favorites response");
  }
}

/** Непонятный / пустой / null-ответ CMS — пустой список, не ошибка. */
function parseFavoriteSkuIds(raw: unknown): string[] {
  const fromUnknown = (value: unknown): string[] => {
    const parsed = z
      .union([
        z.null().transform(() => [] as string[]),
        z.undefined().transform(() => [] as string[]),
        z.string().transform((id) => {
          const trimmed = id.trim();
          return trimmed ? [trimmed] : [];
        }),
        z.array(z.unknown()).transform((items) => items.flatMap(fromUnknown)),
        z
          .looseObject({
            id: z.string().optional(),
            result: z.unknown().optional(),
            data: z.unknown().optional(),
            content: z.unknown().optional(),
            items: z.unknown().optional(),
          })
          .transform((obj) => [
            ...(obj.id?.trim() ? [obj.id.trim()] : []),
            ...fromUnknown(obj.result),
            ...fromUnknown(obj.data),
            ...fromUnknown(obj.content),
            ...fromUnknown(obj.items),
          ]),
      ])
      .safeParse(value);
    return parsed.success ? parsed.data : [];
  };
  return [...new Set(fromUnknown(raw))];
}

export async function fetchFavoriteSellerSkuIds(): Promise<string[]> {
  const raw = await postSellerFavorite("getFavoriteSellerSKUs");
  if (raw == null) return [];
  const validate = (value: unknown): boolean => {
    if (typeof value === "string") return Boolean(value.trim());
    if (Array.isArray(value)) return value.every(validate);
    if (typeof value !== "object" || value === null) return false;
    const object = value as Record<string, unknown>;
    if (typeof object.id === "string" && object.id.trim()) return true;
    const fields = ["result", "data", "content", "items"].filter((field) =>
      Object.hasOwn(object, field),
    );
    return (
      fields.length > 0 && fields.every((field) => validate(object[field]))
    );
  };
  if (!validate(raw)) throw new Error("Invalid favorites membership response");
  return parseFavoriteSkuIds(raw);
}

export async function fetchAddFavoriteSellerSku(
  sellerSkuId: string,
): Promise<string[]> {
  const ids = parseFavoriteSkuIds(
    await postSellerFavorite("addFavoriteSellerSKU", sellerSkuId),
  );
  return ids.includes(sellerSkuId) ? ids : [...ids, sellerSkuId];
}

export async function fetchRemoveFavoriteSellerSku(
  sellerSkuId: string,
): Promise<void> {
  await postSellerFavorite("removeFavoriteSellerSKU", sellerSkuId);
}
