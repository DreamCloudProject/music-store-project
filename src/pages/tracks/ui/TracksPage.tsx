import { useQueryClient } from "@tanstack/react-query";
import { Link, useParams, useSearch } from "@tanstack/react-router";
import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useFavoriteSellerSkuIdsQuery } from "@/features/toggle-track-favorite";
import { Button } from "@/shared/ui/button";
import { toPlayerBarTrack, usePlaybackStore } from "@/widgets/player-bar";
import {
  PlaylistsPanel,
  usePlaylistQuery,
  usePlaylistsQuery,
} from "@/widgets/playlists";
import {
  parkSlicedTracksListPages,
  parkTracksListPageOrphans,
  prefetchTracksList,
  usePotentialTracksQuery,
  useTracksListQuery,
  type TracksUiParams,
} from "@/widgets/tracks-catalog";
import { TracksFiltersPanel } from "@/widgets/tracks-filters";
import { TracksTable } from "@/widgets/tracks-table";

export function TracksPage() {
  const queryClient = useQueryClient();
  const currentTrackId = usePlaybackStore((state) => state.currentTrack?.id);
  const selectTrack = usePlaybackStore((state) => state.selectTrack);
  const setQueue = usePlaybackStore((state) => state.setQueue);
  const { playlistId } = useParams({ strict: false }) as {
    playlistId?: string;
  };
  const {
    search: urlSearch,
    artists,
    genres,
    year,
  } = useSearch({ strict: false }) as {
    search: string;
    artists: string[];
    genres: string[];
    year?: string;
  };
  const { data: playlists = [] } = usePlaylistsQuery();
  const playlistQuery = usePlaylistQuery(playlistId);
  const activePlaylist = playlistId
    ? (playlistQuery.data ??
      playlists.find((playlist) => playlist.id === playlistId))
    : undefined;
  const playlistMissing =
    Boolean(playlistId) &&
    (playlistQuery.isError || (playlistQuery.isSuccess && !playlistQuery.data));
  const [widePlaylists, setWidePlaylists] = useState(
    () => window.matchMedia("(min-width: 1300px)").matches,
  );
  useEffect(() => {
    const mql = window.matchMedia("(min-width: 1300px)");
    const onChange = () => setWidePlaylists(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);
  const params = useMemo((): TracksUiParams => {
    const search = urlSearch.trim();
    if (playlistId) {
      return {
        artists: [],
        genres: [],
        search,
        playlistSkuIds: activePlaylist?.skuIds,
      };
    }
    return { artists, genres, search, year };
  }, [activePlaylist, artists, genres, playlistId, urlSearch, year]);

  const {
    data: tracks = [],
    error,
    fetchNextPage,
    hasNextPage,
    isError,
    isFetchingNextPage,
    isPending,
    isPlaceholderData,
    refetch,
  } = useTracksListQuery(params, !playlistId || activePlaylist != null);
  const { data: potentialTracks = [] } = usePotentialTracksQuery(params);
  const [tracksReloading, setTracksReloading] = useState(false);

  const { data: favoriteIds } = useFavoriteSellerSkuIdsQuery();
  const tracksWithFavorites = useMemo(() => {
    const ids = favoriteIds ? new Set(favoriteIds) : null;
    const withFav = (list: typeof tracks) =>
      ids
        ? list.map((track) => ({
            ...track,
            favorite: ids.has(track.id),
          }))
        : list;
    const canonical = withFav(tracks);
    const potentialTail =
      Boolean(hasNextPage) && (isFetchingNextPage || tracksReloading)
        ? withFav(
            potentialTracks.filter(
              (track) => !canonical.some((row) => row.id === track.id),
            ),
          )
        : [];
    return {
      rows: [...canonical, ...potentialTail],
      queueTracks: canonical,
      placeholderIds: new Set(
        isPlaceholderData
          ? canonical.map((track) => track.id)
          : potentialTail.map((track) => track.id),
      ),
    };
  }, [
    favoriteIds,
    hasNextPage,
    isFetchingNextPage,
    isPlaceholderData,
    potentialTracks,
    tracks,
    tracksReloading,
  ]);

  useEffect(() => {
    if (isPending) return;
    setQueue(tracksWithFavorites.queueTracks.map(toPlayerBarTrack));
  }, [isPending, setQueue, tracksWithFavorites.queueTracks]);

  const tryFetchNext = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  const reloadTracks = () => {
    setTracksReloading(true);
    const page1Ids = parkSlicedTracksListPages(queryClient, params);
    void Promise.all([
      refetch(),
      playlistId ? playlistQuery.refetch() : Promise.resolve(),
    ])
      .then(() => parkTracksListPageOrphans(queryClient, params, page1Ids))
      .finally(() => setTracksReloading(false));
  };

  const pageTitle = activePlaylist?.title ?? "Треки";
  const showPlaylists = !playlistId;

  return (
    <div className="flex min-w-0">
      <section className="min-w-0 flex-1 overflow-x-hidden">
        {playlistId ? (
          <nav className="mb-[51px]" aria-label="Навигация">
            <Button
              asChild
              variant="outline"
              className="h-auto cursor-pointer gap-[3px] rounded-[60px] border-border-strong pt-[5.5px] pb-[9.5px] pl-[10px] pr-[15px] text-base font-normal leading-[1.15] tracking-[0.001em] text-fg shadow-none hover:border-accent-hover hover:bg-transparent hover:text-accent-hover active:border-accent-active active:bg-control-active-bg active:text-accent-active focus-visible:ring-0"
            >
              <Link
                to="/"
                search={{
                  search: urlSearch,
                  artists: [],
                  genres: [],
                  year: undefined,
                }}
                aria-label="Вернуться назад"
                onMouseEnter={() => {
                  void prefetchTracksList(queryClient, {
                    search: urlSearch.trim(),
                    artists: [],
                    genres: [],
                  });
                }}
                onFocus={() => {
                  void prefetchTracksList(queryClient, {
                    search: urlSearch.trim(),
                    artists: [],
                    genres: [],
                  });
                }}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    stroke="currentColor"
                    strokeWidth="2"
                    d="M10 4 6 8l4 4"
                  />
                </svg>
                Назад
              </Link>
            </Button>
          </nav>
        ) : null}

        <h1 className="mb-[49px] text-[3rem] font-semibold leading-[64px]">
          {pageTitle}
        </h1>

        {showPlaylists ? (
          <TracksFiltersPanel className="mb-0 min-[1300px]:mb-[51px]" />
        ) : null}

        {showPlaylists && !widePlaylists ? (
          <PlaylistsPanel layout="mobile" />
        ) : null}

        {playlistMissing ? (
          <p className="mt-6 text-white/50">Плейлист не найден</p>
        ) : null}

        {isError && !playlistMissing ? (
          <div className={showPlaylists ? "" : "mt-6"}>
            <p className="text-red-500">
              Не удалось загрузить треки
              {error instanceof Error ? `: ${error.message}` : ""}
            </p>
            <Button
              type="button"
              variant="outline"
              disabled={tracksReloading}
              onClick={reloadTracks}
              className="mt-3 h-auto cursor-pointer gap-[3px] rounded-[60px] border-border-strong pt-[5.5px] pb-[9.5px] pl-[10px] pr-[15px] text-base font-normal leading-[1.15] tracking-[0.001em] text-fg shadow-none hover:border-accent-hover hover:bg-transparent hover:text-accent-hover active:border-accent-active active:bg-control-active-bg active:text-accent-active focus-visible:ring-0"
              aria-label="Обновить треки"
            >
              <RefreshCw
                className={tracksReloading ? "animate-spin" : undefined}
              />
              Обновить
            </Button>
          </div>
        ) : null}

        {!isError && !playlistMissing ? (
          <div className="mt-6">
            <Button
              type="button"
              variant="outline"
              disabled={isPending || tracksReloading}
              onClick={reloadTracks}
              className="mb-3 h-auto cursor-pointer gap-[3px] rounded-[60px] border-border-strong pt-[5.5px] pb-[9.5px] pl-[10px] pr-[15px] text-base font-normal leading-[1.15] tracking-[0.001em] text-fg shadow-none hover:border-accent-hover hover:bg-transparent hover:text-accent-hover active:border-accent-active active:bg-control-active-bg active:text-accent-active focus-visible:ring-0"
              aria-label="Обновить треки"
            >
              <RefreshCw
                className={tracksReloading ? "animate-spin" : undefined}
              />
              Обновить
            </Button>
            <TracksTable
              tracks={tracksWithFavorites.rows}
              placeholderIds={tracksWithFavorites.placeholderIds}
              isPending={isPending}
              isFetchingNextPage={isFetchingNextPage}
              isPlaceholderData={isPlaceholderData}
              isRevalidating={tracksReloading}
              onEndReached={tryFetchNext}
              activeTrackId={currentTrackId}
              onTrackSelect={(track) => selectTrack(toPlayerBarTrack(track))}
            />
          </div>
        ) : null}
      </section>

      {showPlaylists && widePlaylists ? (
        <PlaylistsPanel layout="desktop" />
      ) : null}
    </div>
  );
}
