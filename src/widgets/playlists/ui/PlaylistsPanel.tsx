import * as React from "react";
import { useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { useVirtualizer, useWindowVirtualizer } from "@tanstack/react-virtual";
import { Link, useSearch } from "@tanstack/react-router";
import { RefreshCw } from "lucide-react";

import { cn } from "@/shared/lib";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { StaleRefetchText } from "@/shared/ui/stale-refetch-text";

import { usePlaylistsQuery } from "../api/playlists.query";
import type { Playlist, PlaylistsPageResponse } from "../api/playlists.types";

const cardClassName = cn(
  "flex h-[150px] w-[250px] cursor-pointer items-center justify-center",
  "bg-linear-to-b from-[#241a4b] to-[#6558a8]",
  "min-w-0 px-[22px] text-center text-2xl leading-[1.33] tracking-[-0.005em] text-[#c8c8c8] break-words no-underline",
  "transition-shadow duration-200",
  "hover:shadow-[0_0_24px_6px_rgba(80,65,146,0.44)]",
  "active:shadow-[0_0_8px_2px_rgba(80,65,146,0.68)]",
);

function PlaylistCard({
  playlist,
  search,
  revalidating,
}: {
  playlist: Playlist;
  search: string;
  revalidating?: boolean;
}) {
  return (
    <Link
      to="/playlist/$playlistId"
      params={{ playlistId: playlist.id }}
      search={{
        search,
        artists: [],
        genres: [],
        year: undefined,
      }}
      className={cardClassName}
      title={
        revalidating
          ? `${playlist.title} (данные из кеша, список загружается)`
          : playlist.title
      }
      data-placeholder={revalidating || undefined}
    >
      <StaleRefetchText active={revalidating}>
        {playlist.title}
      </StaleRefetchText>
    </Link>
  );
}

function PlaylistSlotSkeleton() {
  return (
    <Skeleton
      className="h-[150px] w-[250px] shrink-0 rounded-none"
      aria-hidden
    />
  );
}

function PlaylistsSkeleton({ className }: { className?: string }) {
  return (
    <ul className={cn("m-0 flex list-none flex-col gap-[30px] p-0", className)}>
      {[0, 1, 2, 3, 4].map((key) => (
        <li key={key}>
          <PlaylistSlotSkeleton />
        </li>
      ))}
    </ul>
  );
}

function PlaylistsSkeletonCarousel() {
  return (
    <div className="flex gap-4 overflow-hidden">
      {[0, 1, 2, 3, 4].map((key) => (
        <PlaylistSlotSkeleton key={key} />
      ))}
    </div>
  );
}

/** Колонка справа от 1300px; ниже — горизонтальный виртуальный ряд. */
export function PlaylistsPanel({
  className,
  layout,
}: {
  className?: string;
  layout: "desktop" | "mobile";
}) {
  const queryClient = useQueryClient();
  const {
    data: playlists = [],
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isPending,
    isPlaceholderData,
    isError,
    refetch,
  } = usePlaylistsQuery();
  const [playlistsReloading, setPlaylistsReloading] = React.useState(false);
  const { search = "" } = useSearch({ strict: false }) as {
    search?: string;
  };
  const listRef = React.useRef<HTMLDivElement>(null);
  const parentRef = React.useRef<HTMLDivElement>(null);
  const [scrollMargin, setScrollMargin] = React.useState(0);

  const tailSkeletons = isFetchingNextPage || isPlaceholderData ? 5 : 0;
  const count = playlists.length + tailSkeletons;

  React.useLayoutEffect(() => {
    setScrollMargin(listRef.current?.offsetTop ?? 0);
  }, [count, layout]);

  const ready = !isPending && !isError && playlists.length > 0;
  const windowVirtualizer = useWindowVirtualizer({
    count,
    estimateSize: () => 180,
    overscan: 6,
    scrollMargin,
    enabled: layout === "desktop" && ready,
  });
  // eslint-disable-next-line react-hooks/incompatible-library -- tanstack virtual
  const rowVirtualizer = useVirtualizer({
    count,
    horizontal: true,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 266,
    overscan: 6,
    enabled: layout === "mobile" && ready,
  });

  const lastIndex =
    layout === "desktop"
      ? windowVirtualizer.getVirtualItems().at(-1)?.index
      : rowVirtualizer.getVirtualItems().at(-1)?.index;

  React.useEffect(() => {
    if (
      lastIndex == null ||
      !hasNextPage ||
      isFetchingNextPage ||
      isPlaceholderData
    )
      return;
    if (lastIndex >= playlists.length - 4) {
      void fetchNextPage();
    }
  }, [
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isPlaceholderData,
    lastIndex,
    playlists.length,
  ]);

  const reloadPlaylists = () => {
    setPlaylistsReloading(true);
    queryClient.setQueryData(
      ["playlists", "list"],
      (current: InfiniteData<PlaylistsPageResponse, number> | undefined) =>
        current == null
          ? current
          : {
              pages: current.pages.slice(0, 1),
              pageParams: current.pageParams.slice(0, 1),
            },
    );
    void refetch().finally(() => setPlaylistsReloading(false));
  };
  const reloadButton = (
    <Button
      type="button"
      variant="outline"
      disabled={isPending || isPlaceholderData || playlistsReloading}
      onClick={reloadPlaylists}
      className="h-auto cursor-pointer gap-[3px] rounded-[60px] border-border-strong pt-[5.5px] pb-[9.5px] pl-[10px] pr-[15px] text-base font-normal leading-[1.15] tracking-[0.001em] text-fg shadow-none hover:border-accent-hover hover:bg-transparent hover:text-accent-hover active:border-accent-active active:bg-control-active-bg active:text-accent-active focus-visible:ring-0"
      aria-label="Обновить плейлисты"
    >
      <RefreshCw className={playlistsReloading ? "animate-spin" : undefined} />
      Обновить
    </Button>
  );

  if (layout === "desktop") {
    return (
      <aside
        className={cn(
          "flex w-[250px] shrink-0 justify-center overflow-visible pt-[232px] pr-6 pl-[70px] min-[1300px]:w-[320px]",
          className,
        )}
      >
        <nav
          aria-label="Плейлисты"
          aria-busy={
            isPending ||
            isPlaceholderData ||
            playlistsReloading ||
            isFetchingNextPage
          }
          className="min-w-0 overflow-visible"
        >
          <div className="mb-4">{reloadButton}</div>
          {isPending || isError ? (
            <PlaylistsSkeleton />
          ) : (
            <div
              ref={listRef}
              className="relative w-[250px] overflow-visible"
              style={{ height: windowVirtualizer.getTotalSize() }}
            >
              {windowVirtualizer.getVirtualItems().map((virtualRow) => {
                const playlist = playlists[virtualRow.index];
                return (
                  <div
                    key={playlist?.id ?? `skeleton-${virtualRow.index}`}
                    data-index={virtualRow.index}
                    ref={windowVirtualizer.measureElement}
                    className="absolute top-0 left-0 overflow-visible pb-[30px]"
                    style={{
                      transform: `translateY(${virtualRow.start - windowVirtualizer.options.scrollMargin}px)`,
                    }}
                  >
                    {playlist ? (
                      <PlaylistCard
                        playlist={playlist}
                        search={search}
                        revalidating={playlistsReloading || isPlaceholderData}
                      />
                    ) : (
                      <PlaylistSlotSkeleton />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </nav>
      </aside>
    );
  }

  return (
    <nav
      aria-label="Плейлисты"
      aria-busy={
        isPending ||
        isPlaceholderData ||
        playlistsReloading ||
        isFetchingNextPage
      }
      className={cn("my-[25.5px]", className)}
    >
      <div className="mb-3">{reloadButton}</div>
      {isPending || isError ? (
        <PlaylistsSkeletonCarousel />
      ) : (
        <div
          ref={parentRef}
          className="overflow-x-auto overflow-y-hidden py-6 -my-6 snap-x snap-mandatory"
        >
          <div
            className="relative h-[174px]"
            style={{ width: rowVirtualizer.getTotalSize() }}
          >
            {rowVirtualizer.getVirtualItems().map((virtualRow) => {
              const playlist = playlists[virtualRow.index];
              return (
                <div
                  key={playlist?.id ?? `skeleton-${virtualRow.index}`}
                  data-index={virtualRow.index}
                  ref={rowVirtualizer.measureElement}
                  className="absolute top-0 left-0 snap-start pr-4"
                  style={{
                    transform: `translateX(${virtualRow.start}px)`,
                  }}
                >
                  {playlist ? (
                    <PlaylistCard
                      playlist={playlist}
                      search={search}
                      revalidating={playlistsReloading || isPlaceholderData}
                    />
                  ) : (
                    <PlaylistSlotSkeleton />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </nav>
  );
}
