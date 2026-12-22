import type * as ReactQuery from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  favoriteSellerSkuIdsQueryOptions,
  useFavoritePulse,
  useFavoriteSellerSkuIdsQuery,
  useToggleTrackFavoriteMutation,
} from "../../api/favorite-tracks.query";

vi.hoisted(() => vi.resetModules());

const { mocks, auth } = vi.hoisted(() => ({
  mocks: {
    useQuery: vi.fn(),
    useMutation: vi.fn(),
    useMutationState: vi.fn(),
    useQueryClient: vi.fn(),
    fetchFavoriteSellerSkuIds: vi.fn(),
    fetchAddFavoriteSellerSku: vi.fn(),
    fetchRemoveFavoriteSellerSku: vi.fn(),
  },
  auth: {
    session: { username: "alice" } as { username: string } | null,
    subscribers: [] as Array<() => void>,
  },
}));

vi.mock("@tanstack/react-query", async (importOriginal) => {
  const actual = await importOriginal<typeof ReactQuery>();
  return {
    ...actual,
    useQuery: mocks.useQuery,
    useMutation: mocks.useMutation,
    useMutationState: mocks.useMutationState,
    useQueryClient: mocks.useQueryClient,
  };
});

// Р¤Р°Р»СЊС€РёРІС‹Р№ СЃС‚РѕСЂ: СЃРµР»РµРєС‚РѕСЂ-РІС‹Р·РѕРІС‹ Рё getState() С‡РёС‚Р°СЋС‚ РѕРґРёРЅ РёР·РјРµРЅСЏРµРјС‹Р№ РѕР±СЉРµРєС‚.
vi.mock("@/features/auth/@x/toggle-track-favorite", () => {
  const useAuthStore = Object.assign(
    (selector: (state: { session: unknown }) => unknown) =>
      selector({ session: auth.session }),
    {
      getState: () => ({ session: auth.session }),
      subscribe: (listener: () => void) => {
        auth.subscribers.push(listener);
        return () => {
          auth.subscribers = auth.subscribers.filter((l) => l !== listener);
        };
      },
    },
  );
  return { useAuthStore };
});

vi.mock("../../api/favorite-tracks.api", () => ({
  fetchFavoriteSellerSkuIds: mocks.fetchFavoriteSellerSkuIds,
  fetchAddFavoriteSellerSku: mocks.fetchAddFavoriteSellerSku,
  fetchRemoveFavoriteSellerSku: mocks.fetchRemoveFavoriteSellerSku,
}));

const queryClient = {
  cancelQueries: vi.fn(),
  setQueryData: vi.fn(),
  invalidateQueries: vi.fn(),
};

describe("favorite-tracks.query", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.session = { username: "alice" };
    mocks.useQueryClient.mockReturnValue(queryClient);
  });

  describe("favoriteSellerSkuIdsQueryOptions", () => {
    it("СЃС‚СЂРѕРёС‚ РєР»СЋС‡ РїРѕ username Рё СЃС‚Р°РЅРґР°СЂС‚РЅС‹Рµ РїР°СЂР°РјРµС‚СЂС‹ РєРµС€Р°", () => {
      const options = favoriteSellerSkuIdsQueryOptions("alice");

      expect(options.queryKey).toEqual(["tracks", "favorites", "alice"]);
      expect(options.enabled).toBe(true);
      expect(options.staleTime).toBe(1000 * 60 * 5);
      expect(options.gcTime).toBe(1000 * 60 * 30);
      expect(options.refetchOnWindowFocus).toBe(false);
    });

    it("Р±РµР· username Р·Р°РїСЂРѕСЃ РѕС‚РєР»СЋС‡С‘РЅ", () => {
      expect(favoriteSellerSkuIdsQueryOptions("").enabled).toBe(false);
    });

    it("queryFn РІРѕР·РІСЂР°С‰Р°РµС‚ РёРґРµРЅС‚РёС„РёРєР°С‚РѕСЂС‹ РёР·Р±СЂР°РЅРЅРѕРіРѕ", async () => {
      const options = favoriteSellerSkuIdsQueryOptions("alice");
      mocks.fetchFavoriteSellerSkuIds.mockResolvedValue(["sku1", "sku2"]);
      const signal = { throwIfAborted: vi.fn() };

      await expect(
        options.queryFn?.({ signal } as unknown as Parameters<
          NonNullable<typeof options.queryFn>
        >[0]),
      ).resolves.toEqual(["sku1", "sku2"]);

      expect(mocks.fetchFavoriteSellerSkuIds).toHaveBeenCalledTimes(1);
      expect(signal.throwIfAborted).toHaveBeenCalledTimes(1);
    });

    it("СЃРјРµРЅР° СЃРµСЃСЃРёРё РІРѕ РІСЂРµРјСЏ Р·Р°РїСЂРѕСЃР° РїСЂРµСЂС‹РІР°РµС‚ РµРіРѕ РєР°Рє AbortError", async () => {
      const options = favoriteSellerSkuIdsQueryOptions("alice");
      mocks.fetchFavoriteSellerSkuIds.mockImplementation(async () => {
        auth.session = { username: "bob" };
        return ["sku1"];
      });

      await expect(
        options.queryFn?.({
          signal: { throwIfAborted: vi.fn() },
        } as unknown as Parameters<NonNullable<typeof options.queryFn>>[0]),
      ).rejects.toThrow("Favorites session changed");
    });

    it("РѕС‚СЃСѓС‚СЃС‚РІРёРµ СЃРµСЃСЃРёРё Рє РјРѕРјРµРЅС‚Сѓ РѕС‚РІРµС‚Р° С‚РѕР¶Рµ РїСЂРµСЂС‹РІР°РµС‚ Р·Р°РїСЂРѕСЃ", async () => {
      const options = favoriteSellerSkuIdsQueryOptions("alice");
      mocks.fetchFavoriteSellerSkuIds.mockImplementation(async () => {
        auth.session = null;
        return ["sku1"];
      });

      await expect(
        options.queryFn?.({
          signal: { throwIfAborted: vi.fn() },
        } as unknown as Parameters<NonNullable<typeof options.queryFn>>[0]),
      ).rejects.toThrow("Favorites session changed");
    });
  });

  describe("useFavoriteSellerSkuIdsQuery", () => {
    it("СЃС‚СЂРѕРёС‚ Р·Р°РїСЂРѕСЃ РїРѕ username С‚РµРєСѓС‰РµР№ СЃРµСЃСЃРёРё", () => {
      mocks.useQuery.mockReturnValue({ data: ["sku1"] });

      expect(useFavoriteSellerSkuIdsQuery()).toEqual({ data: ["sku1"] });
      expect(mocks.useQuery).toHaveBeenCalledTimes(1);

      const options = mocks.useQuery.mock.calls[0][0];
      expect(options.queryKey).toEqual(["tracks", "favorites", "alice"]);
    });

    it("Р±РµР· СЃРµСЃСЃРёРё РёСЃРїРѕР»СЊР·СѓРµС‚ РїСѓСЃС‚РѕР№ username Рё РѕС‚РєР»СЋС‡С‘РЅРЅС‹Р№ Р·Р°РїСЂРѕСЃ", () => {
      auth.session = null;
      useFavoriteSellerSkuIdsQuery();

      const options = mocks.useQuery.mock.calls[0][0];
      expect(options.queryKey).toEqual(["tracks", "favorites", ""]);
      expect(options.enabled).toBe(false);
    });
  });

  describe("useToggleTrackFavoriteMutation", () => {
    interface ToggleMutationContext {
      session: { username: string } | null;
      username: string;
    }

    interface ToggleMutationConfig {
      mutationFn: (vars: { id: string; favorite: boolean }) => Promise<unknown>;
      onMutate: (vars: {
        id: string;
        favorite: boolean;
      }) => Promise<ToggleMutationContext>;
      onError: (
        error: unknown,
        vars: { id: string; favorite: boolean },
        context: ToggleMutationContext | undefined,
      ) => void;
      onSettled: (
        data: unknown,
        error: unknown,
        vars: { id: string; favorite: boolean },
        context: ToggleMutationContext | undefined,
      ) => Promise<unknown>;
    }

    let config: ToggleMutationConfig;

    beforeEach(() => {
      let captured: ToggleMutationConfig | undefined;
      mocks.useQueryClient.mockReturnValue(queryClient);
      mocks.useMutation.mockImplementation((mutationConfig: never) => {
        captured = mutationConfig as ToggleMutationConfig;
        return { mutate: vi.fn() };
      });
      useToggleTrackFavoriteMutation();
      config = captured!;
    });

    it("mutationFn РїСЂРё favorite=true РІС‹Р·С‹РІР°РµС‚ РґРѕР±Р°РІР»РµРЅРёРµ", async () => {
      mocks.fetchAddFavoriteSellerSku.mockResolvedValue(undefined);

      await expect(
        config.mutationFn({ id: "t1", favorite: true }),
      ).resolves.toEqual({
        id: "t1",
        favorite: true,
      });
      expect(mocks.fetchAddFavoriteSellerSku).toHaveBeenCalledWith("t1");
      expect(mocks.fetchRemoveFavoriteSellerSku).not.toHaveBeenCalled();
    });

    it("mutationFn РїСЂРё favorite=false РІС‹Р·С‹РІР°РµС‚ СѓРґР°Р»РµРЅРёРµ", async () => {
      mocks.fetchRemoveFavoriteSellerSku.mockResolvedValue(undefined);

      await expect(
        config.mutationFn({ id: "t1", favorite: false }),
      ).resolves.toEqual({
        id: "t1",
        favorite: false,
      });
      expect(mocks.fetchRemoveFavoriteSellerSku).toHaveBeenCalledWith("t1");
      expect(mocks.fetchAddFavoriteSellerSku).not.toHaveBeenCalled();
    });

    it("onMutate РѕС‚РјРµРЅСЏРµС‚ Р·Р°РїСЂРѕСЃ Рё РѕРїС‚РёРјРёСЃС‚РёС‡РЅРѕ РґРѕР±Р°РІР»СЏРµС‚ id", async () => {
      await config.onMutate({ id: "t1", favorite: true });

      const key = ["tracks", "favorites", "alice"];
      expect(queryClient.cancelQueries).toHaveBeenCalledWith({ queryKey: key });
      expect(queryClient.setQueryData).toHaveBeenCalledTimes(1);

      const [, updater] = queryClient.setQueryData.mock.calls[0];
      expect(updater(null)).toEqual(["t1"]);
      expect(updater(["t2"])).toEqual(["t2", "t1"]);
    });

    it("onMutate РЅРµ РґСѓР±Р»РёСЂСѓРµС‚ СѓР¶Рµ РґРѕР±Р°РІР»РµРЅРЅС‹Р№ id", async () => {
      await config.onMutate({ id: "t1", favorite: true });

      const [, updater] = queryClient.setQueryData.mock.calls[0];
      expect(updater(["t1", "t2"])).toEqual(["t1", "t2"]);
    });

    it("onMutate РїСЂРё СѓРґР°Р»РµРЅРёРё С„РёР»СЊС‚СЂСѓРµС‚ id РёР· СЃРїРёСЃРєР°", async () => {
      await config.onMutate({ id: "t1", favorite: false });

      const [, updater] = queryClient.setQueryData.mock.calls[0];
      expect(updater(["t1", "t2"])).toEqual(["t2"]);
      expect(updater(null)).toEqual([]);
    });

    it("onError откатывает оптимистичное изменение", () => {
      const context = { session: auth.session, username: "alice" };
      config.onError(
        new Error("network"),
        { id: "t1", favorite: true },
        context,
      );

      expect(queryClient.setQueryData).toHaveBeenCalledTimes(1);
      const [, updater] = queryClient.setQueryData.mock.calls[0];
      expect(updater(["t2"])).toEqual(["t2"]);
      expect(updater(["t1", "t2"])).toEqual(["t2"]);
    });

    it("onError не трогает кеш другого пользователя после смены сессии", () => {
      const context = { session: auth.session, username: "alice" };
      auth.session = { username: "bob" };

      config.onError(
        new Error("network"),
        { id: "t1", favorite: true },
        context,
      );

      expect(queryClient.setQueryData).not.toHaveBeenCalled();
    });

    it("onMutate не пишет оптимистичное изменение, если сессия сменилась во время cancelQueries", async () => {
      queryClient.cancelQueries.mockImplementationOnce(async () => {
        auth.session = { username: "bob" };
      });

      await config.onMutate({ id: "t1", favorite: true });

      expect(queryClient.setQueryData).not.toHaveBeenCalled();
    });

    it("onSettled инвалидирует избранное и список «моих треков» текущего пользователя", async () => {
      const context = { session: auth.session, username: "alice" };
      await config.onSettled(
        undefined,
        null,
        { id: "t1", favorite: true },
        context,
      );

      expect(queryClient.invalidateQueries).toHaveBeenCalledTimes(2);
      expect(queryClient.invalidateQueries).toHaveBeenNthCalledWith(1, {
        queryKey: ["tracks", "favorites", "alice"],
      });
      expect(queryClient.invalidateQueries).toHaveBeenNthCalledWith(2, {
        queryKey: ["tracks", "my", "alice"],
      });
    });

    it("onSettled не инвалидирует кеш после смены сессии", async () => {
      const context = { session: auth.session, username: "alice" };
      auth.session = { username: "bob" };

      await config.onSettled(
        undefined,
        null,
        { id: "t1", favorite: true },
        context,
      );

      expect(queryClient.invalidateQueries).not.toHaveBeenCalled();
    });
  });

  describe("useFavoritePulse", () => {
    it("РІРѕР·РІСЂР°С‰Р°РµС‚ null, РµСЃР»Рё РЅРµС‚ РЅРµР·Р°РІРµСЂС€С‘РЅРЅС‹С… РјСѓС‚Р°С†РёР№", () => {
      mocks.useMutationState.mockReturnValue([]);
      expect(useFavoritePulse("t1")).toBeNull();

      mocks.useMutationState.mockReturnValue([undefined]);
      expect(useFavoritePulse("t1")).toBeNull();
    });

    it("РІРѕР·РІСЂР°С‰Р°РµС‚ add РґР»СЏ РґРѕР±Р°РІР»СЏРµРјРѕРіРѕ С‚СЂРµРєР°", () => {
      mocks.useMutationState.mockReturnValue([{ id: "t1", favorite: true }]);
      expect(useFavoritePulse("t1")).toBe("add");
    });

    it("РІРѕР·РІСЂР°С‰Р°РµС‚ remove РґР»СЏ СѓРґР°Р»СЏРµРјРѕРіРѕ С‚СЂРµРєР°", () => {
      mocks.useMutationState.mockReturnValue([{ id: "t1", favorite: false }]);
      expect(useFavoritePulse("t1")).toBe("remove");
    });

    it("РїСѓР»СЊСЃ РґСЂСѓРіРѕРіРѕ С‚СЂРµРєР° РёРіРЅРѕСЂРёСЂСѓРµС‚СЃСЏ", () => {
      mocks.useMutationState.mockReturnValue([{ id: "t2", favorite: true }]);
      expect(useFavoritePulse("t1")).toBeNull();
    });

    it("С„РёР»СЊС‚СЂ РјСѓС‚Р°С†РёР№ РєР»СЋС‡РµРІРѕР№ Рё СЃС‚Р°С‚СѓСЃРЅС‹Р№", () => {
      mocks.useMutationState.mockReturnValue([]);
      useFavoritePulse("t1");

      expect(mocks.useMutationState).toHaveBeenCalledWith({
        filters: {
          mutationKey: ["tracks", "favorite-toggle"],
          status: "pending",
        },
        select: expect.any(Function),
      });
    });
  });
});
