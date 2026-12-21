import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearch } from "@tanstack/react-router";
import { useEffect, useMemo } from "react";

import { mapCmsTrack } from "@/entities/track";
import { useAuthStore } from "@/features/auth";
import { useFavoriteSellerSkuIdsQuery } from "@/features/toggle-track-favorite";
import { toPlayerBarTrack, usePlaybackStore } from "@/widgets/player-bar";
import {
  missingTracksQueryOptions,
  type CmsSellerSkuItem,
} from "@/widgets/tracks-catalog";
import { TracksTable } from "@/widgets/tracks-table";

const emptyIds: string[] = [];

export function MyTracksPage() {
  const queryClient = useQueryClient();
  const username = useAuthStore((state) => state.session?.username) ?? "";
  const { search: urlSearch } = useSearch({ from: "/_studio/my-tracks" });
  const currentTrackId = usePlaybackStore((state) => state.currentTrack?.id);
  const selectTrack = usePlaybackStore((state) => state.selectTrack);
  const setQueue = usePlaybackStore((state) => state.setQueue);
  const idsQuery = useFavoriteSellerSkuIdsQuery();
  const ids = idsQuery.data ?? emptyIds;

  const byIdQueries = useQueries({
    queries: ids.map((id) => ({
      queryKey: ["tracks", "byId", id] as const,
      queryFn: () =>
        queryClient.getQueryData<CmsSellerSkuItem>(["tracks", "byId", id]),
      enabled: false,
      staleTime: 1000 * 60 * 5,
      gcTime: 1000 * 60 * 30,
    })),
  });

  const missingIds = ids.filter((_, index) => byIdQueries[index]?.data == null);

  const hydrateQuery = useQuery({
    ...missingTracksQueryOptions(queryClient, ids, username),
    enabled: Boolean(username) && idsQuery.isSuccess && missingIds.length > 0,
  });

  const tracks = useMemo(() => {
    const visible = ids.flatMap((_, index) => {
      const item = byIdQueries[index]?.data;
      if (item == null) return [];
      return [{ ...mapCmsTrack(item), favorite: true }];
    });
    const needle = urlSearch.trim().toLowerCase();
    if (!needle) return visible;
    return visible.filter((track) =>
      `${track.title}\u0000${track.artist}\u0000${track.album}`
        .toLowerCase()
        .includes(needle),
    );
  }, [byIdQueries, ids, urlSearch]);

  const isPending =
    (idsQuery.isPending && !ids.length) ||
    (ids.length > 0 && tracks.length === 0 && hydrateQuery.isPending);
  const isError = idsQuery.isError || hydrateQuery.isError;
  const pendingRowCount =
    !isPending && idsQuery.isSuccess ? missingIds.length : 0;

  useEffect(() => {
    if (isPending || !idsQuery.isSuccess) return;
    setQueue(tracks.map(toPlayerBarTrack));
  }, [idsQuery.isSuccess, isPending, setQueue, tracks]);

  return (
    <section>
      <h1 className="mb-[49px] text-[3rem] font-semibold leading-[64px]">
        Мои треки
      </h1>

      {isError ? (
        <p className="mt-6 text-red-500">Не удалось загрузить избранное</p>
      ) : null}

      {!isError && !isPending && !ids.length ? (
        <p className="mt-6 text-white/50">Пока нет избранных треков</p>
      ) : null}

      {!isError &&
      !isPending &&
      ids.length > 0 &&
      !tracks.length &&
      pendingRowCount === 0 ? (
        <p className="mt-6 text-white/50">Ничего не найдено</p>
      ) : null}

      {!isError && (isPending || tracks.length > 0 || pendingRowCount > 0) ? (
        <div className="mt-6">
          <TracksTable
            tracks={tracks}
            isPending={isPending}
            isFetchingNextPage={false}
            pendingRowCount={pendingRowCount}
            activeTrackId={currentTrackId}
            onTrackSelect={(track) => selectTrack(toPlayerBarTrack(track))}
          />
        </div>
      ) : null}
    </section>
  );
}
