import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiFetch } from "@/features/auth/@x/toggle-track-favorite";

import {
  fetchAddFavoriteSellerSku,
  fetchFavoriteSellerSkuIds,
  fetchRemoveFavoriteSellerSku,
} from "../../api/favorite-tracks.api";

vi.hoisted(() => vi.resetModules());

vi.mock("@/features/auth/@x/toggle-track-favorite", () => ({
  apiFetch: vi.fn(),
}));

const mockedApiFetch = vi.mocked(apiFetch);

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function lastRequestBody(): Record<string, unknown> {
  const [, init] = mockedApiFetch.mock.calls.at(-1)!;
  return JSON.parse(String(init?.body));
}

describe("favorite-tracks.api", () => {
  beforeEach(() => {
    mockedApiFetch.mockReset();
  });

  describe("fetchFavoriteSellerSkuIds", () => {
    it("массив строк: trim и dedup", async () => {
      mockedApiFetch.mockResolvedValue(
        jsonResponse([" sku1 ", "sku2", "sku1"]),
      );
      await expect(fetchFavoriteSellerSkuIds()).resolves.toEqual([
        "sku1",
        "sku2",
      ]);
    });

    // TODO(review.md №2): та же строгость валидации — один пробельный
    // элемент массива отклоняет весь ответ.
    it("пробельная строка в массиве отклоняет весь ответ (баг №2)", async () => {
      mockedApiFetch.mockResolvedValue(jsonResponse(["sku1", "  "]));
      await expect(fetchFavoriteSellerSkuIds()).rejects.toThrow(
        "Invalid favorites membership response",
      );
    });

    it("объекты с id и result раскрываются рекурсивно", async () => {
      mockedApiFetch.mockResolvedValue(
        jsonResponse([{ id: " sku1 " }, { result: [{ id: "sku2" }] }]),
      );
      await expect(fetchFavoriteSellerSkuIds()).resolves.toEqual([
        "sku1",
        "sku2",
      ]);
    });

    it("вложенные data / content / items раскрываются", async () => {
      mockedApiFetch.mockResolvedValue(
        jsonResponse({
          data: [{ id: "sku1" }],
          content: [{ items: [{ id: "sku2" }] }],
        }),
      );
      await expect(fetchFavoriteSellerSkuIds()).resolves.toEqual([
        "sku1",
        "sku2",
      ]);
    });

    it("пустой ответ — пустой список (контракт, фикс бага №2)", async () => {
      mockedApiFetch.mockResolvedValue(new Response("", { status: 200 }));
      await expect(fetchFavoriteSellerSkuIds()).resolves.toEqual([]);
    });

    it("непустое тело с битым JSON бросает", async () => {
      mockedApiFetch.mockResolvedValue(
        new Response("{broken", {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
      await expect(fetchFavoriteSellerSkuIds()).rejects.toThrow(
        "Invalid JSON in favorites response",
      );
    });

    it("не-ok ответ бросает с текстом тела", async () => {
      mockedApiFetch.mockResolvedValue(new Response("boom", { status: 500 }));
      await expect(fetchFavoriteSellerSkuIds()).rejects.toThrow("boom");
    });

    it("контракт запроса: POST с beanId и functionName getFavoriteSellerSKUs", async () => {
      mockedApiFetch.mockResolvedValue(jsonResponse([]));
      await fetchFavoriteSellerSkuIds();
      const body = lastRequestBody();
      expect(mockedApiFetch.mock.calls.at(-1)![1]?.method).toBe("POST");
      expect(body).toMatchObject({
        beanId: "sellerRegistrationServiceImpl",
        scope: "PROTOTYPE",
        functionName: "getFavoriteSellerSKUs",
        args: [],
      });
    });
  });

  describe("fetchAddFavoriteSellerSku", () => {
    it("дописывает sellerSkuId, если его нет в ответе", async () => {
      mockedApiFetch.mockResolvedValue(jsonResponse(["sku1"]));
      await expect(fetchAddFavoriteSellerSku("sku2")).resolves.toEqual([
        "sku1",
        "sku2",
      ]);
    });

    it("не дублирует sellerSkuId, если он уже в ответе", async () => {
      mockedApiFetch.mockResolvedValue(jsonResponse(["sku1", "sku2"]));
      await expect(fetchAddFavoriteSellerSku("sku2")).resolves.toEqual([
        "sku1",
        "sku2",
      ]);
    });

    it("пустой ответ — только sellerSkuId", async () => {
      mockedApiFetch.mockResolvedValue(new Response("", { status: 200 }));
      await expect(fetchAddFavoriteSellerSku("sku1")).resolves.toEqual([
        "sku1",
      ]);
    });

    it("контракт запроса: args с sellerSkuId", async () => {
      mockedApiFetch.mockResolvedValue(jsonResponse([]));
      await fetchAddFavoriteSellerSku("sku1");
      expect(lastRequestBody()).toMatchObject({
        functionName: "addFavoriteSellerSKU",
        args: [{ "0": "sku1" }],
      });
    });
  });

  describe("fetchRemoveFavoriteSellerSku", () => {
    it("ok-ответ резолвится без значения", async () => {
      mockedApiFetch.mockResolvedValue(jsonResponse(null));
      await expect(
        fetchRemoveFavoriteSellerSku("sku1"),
      ).resolves.toBeUndefined();
    });

    it("не-ok ответ бросает с текстом тела", async () => {
      mockedApiFetch.mockResolvedValue(new Response("nope", { status: 403 }));
      await expect(fetchRemoveFavoriteSellerSku("sku1")).rejects.toThrow(
        "nope",
      );
    });

    it("контракт запроса: args с sellerSkuId", async () => {
      mockedApiFetch.mockResolvedValue(jsonResponse(null));
      await fetchRemoveFavoriteSellerSku("sku1");
      expect(lastRequestBody()).toMatchObject({
        functionName: "removeFavoriteSellerSKU",
        args: [{ "0": "sku1" }],
      });
    });
  });
});
