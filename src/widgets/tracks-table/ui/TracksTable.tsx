import { Clock } from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { useWindowVirtualizer } from "@tanstack/react-virtual";

import type { Track } from "@/entities/track";
import { TrackFavoriteToggle } from "@/features/toggle-track-favorite";
import { cn } from "@/shared/lib";
import { Skeleton } from "@/shared/ui/skeleton";
import { StaleRefetchText } from "@/shared/ui/stale-refetch-text";

export interface TracksTableProps {
  tracks: Track[];
  placeholderIds?: ReadonlySet<string>;
  isPending?: boolean;
  isFetchingNextPage?: boolean;
  isPlaceholderData?: boolean;
  isRevalidating?: boolean;
  pendingRowCount?: number;
  activeTrackId?: string;
  onTrackSelect?: (track: Track) => void;
  onEndReached?: () => void;
  className?: string;
}

function TrackCover({ coverUrl }: { coverUrl?: string }) {
  const [broken, setBroken] = useState(false);

  return (
    <div className="flex size-[51px] shrink-0 items-center justify-center bg-[#313131]">
      {coverUrl && !broken ? (
        <img
          src={coverUrl}
          alt=""
          className="size-full object-cover"
          onError={() => setBroken(true)}
        />
      ) : (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="19"
          height="19"
          fill="none"
          aria-hidden="true"
          viewBox="0 0 19 19"
        >
          <path
            stroke="#4e4e4e"
            strokeWidth="1.5"
            d="M7.5 15.6v-14m0-.1 11-1m0 .1v12"
          />
          <ellipse
            cx="4"
            cy="15.547"
            stroke="#4e4e4e"
            strokeWidth="1.5"
            rx="3.5"
            ry="2"
          />
          <ellipse
            cx="15"
            cy="12.547"
            stroke="#4e4e4e"
            strokeWidth="1.5"
            rx="3.5"
            ry="2"
          />
        </svg>
      )}
    </div>
  );
}

function SkeletonRow() {
  return (
    <>
      <div className="flex min-w-0 items-center gap-[17px]">
        <Skeleton
          className="size-[51px] shrink-0 rounded-[2px] bg-[#313131]"
          aria-hidden
        />
        <Skeleton
          className="h-[18px] max-w-[50%] flex-1 rounded-[2px] bg-[#313131]"
          aria-hidden
        />
      </div>
      <div className="flex min-w-0 items-center">
        <Skeleton
          className="h-[18px] max-w-[50%] w-full rounded-[2px] bg-[#313131]"
          aria-hidden
        />
      </div>
      <div className="flex min-w-0 items-center">
        <Skeleton
          className="h-[18px] max-w-[50%] w-full rounded-[2px] bg-[#313131]"
          aria-hidden
        />
      </div>
      <div className="flex min-w-0 items-center justify-end gap-[12.5px]">
        <Skeleton
          className="size-[22px] shrink-0 rounded-full bg-[#313131]"
          aria-hidden
        />
        <Skeleton
          className="h-[18px] min-w-0 flex-[2] rounded-[2px] bg-[#313131]"
          aria-hidden
        />
      </div>
    </>
  );
}

const headCell =
  "flex min-w-0 items-center bg-transparent p-0 h-auto pb-3 font-normal text-base leading-[1.15] tracking-[0.001em] text-[#b0b0b0]";

const cellBase =
  "flex min-w-0 items-center bg-transparent p-0 font-normal text-[14px] leading-[1.7] text-[#696969]";

const cellText = "min-w-0 break-words";

export function TracksTable({
  tracks,
  placeholderIds,
  isPending = false,
  isFetchingNextPage = false,
  isPlaceholderData = false,
  isRevalidating = false,
  pendingRowCount = 0,
  activeTrackId,
  onTrackSelect,
  onEndReached,
  className,
}: TracksTableProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const [scrollMargin, setScrollMargin] = useState(0);
  const draftRows = placeholderIds != null && placeholderIds.size > 0;
  const tailSkeletons = isPending
    ? 10
    : isPlaceholderData || draftRows
      ? 1
      : isFetchingNextPage
        ? 10
        : pendingRowCount;
  const count = (isPending ? 0 : tracks.length) + tailSkeletons;

  useLayoutEffect(() => {
    setScrollMargin(listRef.current?.offsetTop ?? 0);
  }, [count]);

  const virtualizer = useWindowVirtualizer({
    count,
    estimateSize: () => 72,
    overscan: 8,
    scrollMargin,
  });

  const lastIndex = virtualizer.getVirtualItems().at(-1)?.index;

  useEffect(() => {
    if (lastIndex == null || onEndReached == null) return;
    if (lastIndex >= count - 3) onEndReached();
  }, [count, lastIndex, onEndReached]);

  return (
    <div
      className={cn("min-w-0 w-full", className)}
      role="table"
      aria-label="Список треков"
      aria-busy={
        isPending || isFetchingNextPage || isRevalidating || isPlaceholderData
      }
    >
      <div className="tracks-table w-full" role="rowgroup">
        <div className="contents" role="row">
          <div className={headCell} role="columnheader">
            Трек
          </div>
          <div className={headCell} role="columnheader">
            Исполнитель
          </div>
          <div className={headCell} role="columnheader">
            Альбом
          </div>
          <div
            className={cn(headCell, "justify-end gap-[12.5px]")}
            role="columnheader"
          >
            <Clock className="size-3 shrink-0 text-[#696969]" aria-hidden />
            <span
              className="invisible w-[2.5rem] text-right text-[16px] leading-[1.1] tracking-[0.001em] tabular-nums"
              aria-hidden
            >
              0:00
            </span>
            <span className="sr-only">Длительность</span>
          </div>
        </div>
      </div>

      <div
        ref={listRef}
        role="rowgroup"
        style={{
          height: `${virtualizer.getTotalSize()}px`,
          position: "relative",
          width: "100%",
        }}
      >
        {virtualizer.getVirtualItems().map((virtualRow) => {
          const track = isPending ? undefined : tracks[virtualRow.index];
          const selectTrack = () => {
            if (track) onTrackSelect?.(track);
          };
          const onPlayKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
            if (e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            selectTrack();
          };
          const playName = track
            ? `Играть ${track.title} — ${track.artist}`
            : undefined;
          const active = track != null && activeTrackId === track.id;
          const isPlaceholderRow =
            track != null && (placeholderIds?.has(track.id) ?? false);
          const shimmer = isRevalidating || isPlaceholderRow;
          return (
            <div
              key={
                track == null
                  ? `skeleton-${virtualRow.index}`
                  : isPlaceholderRow
                    ? `ph-${track.id}`
                    : track.id
              }
              data-index={virtualRow.index}
              ref={virtualizer.measureElement}
              role="row"
              className={cn(
                "tracks-table-row absolute top-0 left-0 w-full cursor-pointer pb-3",
                isPlaceholderRow && "opacity-80",
              )}
              style={{
                transform: `translateY(${virtualRow.start - virtualizer.options.scrollMargin}px)`,
              }}
            >
              {track == null ? (
                <SkeletonRow />
              ) : (
                <>
                  <div
                    className={cn(cellBase, "gap-[17px]")}
                    tabIndex={0}
                    role="button"
                    aria-pressed={active}
                    aria-label={playName}
                    onClick={selectTrack}
                    onKeyDown={onPlayKeyDown}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-[17px]">
                      <TrackCover coverUrl={track.coverUrl} />
                      <StaleRefetchText
                        as="p"
                        active={shimmer}
                        className={cn(
                          cellText,
                          "text-[16px] leading-[1.1] tracking-[0.001em] text-white select-text",
                        )}
                      >
                        {track.title}
                      </StaleRefetchText>
                    </div>
                  </div>
                  <div
                    className={cn(
                      cellBase,
                      "text-[16px] leading-[1.1] tracking-[0.001em] text-white",
                    )}
                    tabIndex={0}
                    role="button"
                    aria-pressed={active}
                    aria-label={`${playName}, исполнитель`}
                    onClick={selectTrack}
                    onKeyDown={onPlayKeyDown}
                  >
                    <StaleRefetchText active={shimmer} className={cellText}>
                      {track.artist}
                    </StaleRefetchText>
                  </div>
                  <div
                    className={cn(
                      cellBase,
                      "text-[16px] leading-[1.1] tracking-[0.001em] text-[#b0b0b0] select-text",
                    )}
                    tabIndex={0}
                    role="button"
                    aria-pressed={active}
                    aria-label={`${playName}, альбом`}
                    onClick={selectTrack}
                    onKeyDown={onPlayKeyDown}
                  >
                    <StaleRefetchText active={shimmer} className={cellText}>
                      {track.album}
                    </StaleRefetchText>
                  </div>
                  <div
                    className={cn(
                      cellBase,
                      "shrink-0 justify-end gap-[12.5px]",
                    )}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <TrackFavoriteToggle
                      trackId={track.id}
                      favorite={track.favorite}
                    />
                    <StaleRefetchText
                      as="p"
                      active={shimmer}
                      className="min-w-[2.5rem] shrink-0 whitespace-nowrap text-right text-[16px] leading-[1.1] tracking-[0.001em] text-[#b0b0b0] tabular-nums"
                    >
                      {track.duration ?? ""}
                    </StaleRefetchText>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
