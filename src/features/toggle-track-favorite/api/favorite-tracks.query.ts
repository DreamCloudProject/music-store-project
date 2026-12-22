import {
  queryOptions,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { useAuthStore } from "@/features/auth/@x/toggle-track-favorite";

import {
  fetchAddFavoriteSellerSku,
  fetchFavoriteSellerSkuIds,
  fetchRemoveFavoriteSellerSku,
} from "../api/favorite-tracks.api";

function favoritesQueryKey(username: string) {
  return ["tracks", "favorites", username] as const;
}

function patchFavoriteIds(
  old: string[] | null | undefined,
  id: string,
  favorite: boolean,
) {
  const current = old ?? [];
  return favorite
    ? current.includes(id)
      ? current
      : [...current, id]
    : current.filter((item) => item !== id);
}

export function favoriteSellerSkuIdsQueryOptions(username: string) {
  return queryOptions({
    queryKey: favoritesQueryKey(username),
    enabled: Boolean(username),
    queryFn: async ({ signal }) => {
      const session = useAuthStore.getState().session;
      const ids = await fetchFavoriteSellerSkuIds();
      signal.throwIfAborted();
      if (useAuthStore.getState().session !== session) {
        throw new DOMException("Favorites session changed", "AbortError");
      }
      return ids;
    },
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 30,
    refetchOnWindowFocus: false,
  });
}

export function useFavoriteSellerSkuIdsQuery() {
  const username = useAuthStore((state) => state.session?.username) ?? "";
  return useQuery(favoriteSellerSkuIdsQueryOptions(username));
}

export function useToggleTrackFavoriteMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ["tracks", "favorite-toggle"],
    mutationFn: async ({ id, favorite }: { id: string; favorite: boolean }) => {
      if (favorite) {
        await fetchAddFavoriteSellerSku(id);
        return { id, favorite: true };
      }
      await fetchRemoveFavoriteSellerSku(id);
      return { id, favorite: false };
    },
    onMutate: async ({ id, favorite }) => {
      const session = useAuthStore.getState().session;
      const username = session?.username ?? "";
      if (!username) return { session, username };
      const queryKey = favoritesQueryKey(username);
      await queryClient.cancelQueries({ queryKey });
      if (useAuthStore.getState().session !== session) {
        return { session, username };
      }
      queryClient.setQueryData<string[] | null>(queryKey, (old) =>
        patchFavoriteIds(old, id, favorite),
      );
      return { session, username };
    },
    onError: (_error, { id, favorite }, context) => {
      if (
        !context?.username ||
        useAuthStore.getState().session !== context.session
      ) {
        return;
      }
      queryClient.setQueryData<string[] | null>(
        favoritesQueryKey(context.username),
        (old) => patchFavoriteIds(old, id, !favorite),
      );
    },
    onSettled: async (_data, _error, _variables, context) => {
      if (
        !context?.username ||
        useAuthStore.getState().session !== context.session
      ) {
        return;
      }
      await queryClient.invalidateQueries({
        queryKey: favoritesQueryKey(context.username),
      });
      await queryClient.invalidateQueries({
        queryKey: ["tracks", "my", context.username],
      });
    },
  });
}

export function useFavoritePulse(trackId: string): "add" | "remove" | null {
  const pending = useMutationState({
    filters: { mutationKey: ["tracks", "favorite-toggle"], status: "pending" },
    select: (mutation) =>
      mutation.state.variables as
        | { id?: string; favorite?: boolean }
        | undefined,
  }).find((variables) => variables?.id === trackId);
  if (!pending) return null;
  return pending.favorite ? "add" : "remove";
}
