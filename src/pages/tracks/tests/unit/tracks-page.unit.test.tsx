import type * as ReactQuery from "@tanstack/react-query";
import type * as ReactRouter from "@tanstack/react-router";
import type { ReactNode } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Track } from "@/entities/track";
import type { TracksFiltersPanelProps } from "@/widgets/tracks-filters";
import type { TracksTableProps } from "@/widgets/tracks-table";

import { TracksPage } from "../../ui/TracksPage";

interface MockLinkProps {
  children?: ReactNode;
  to?: string;
  search?: unknown;
  params?: unknown;
  className?: string;
  "aria-label"?: string;
  onMouseEnter?: () => void;
  onFocus?: () => void;
}

const mocks = vi.hoisted(() => {
  const invalidateQueries = vi.fn();

  return {
    tracksListQuery: vi.fn(),
    potentialTracksQuery: vi.fn(),
    playlistsQuery: vi.fn(),
    playlistQuery: vi.fn(),
    favoriteIdsQuery: vi.fn(),
    parkSlicedTracksListPages: vi.fn(),
    parkTracksListPageOrphans: vi.fn(),
    prefetchTracksList: vi.fn(),
    fetchNextPage: vi.fn(),
    refetchTracks: vi.fn(),
    refetchPlaylist: vi.fn(),
    invalidateQueries,
    queryClient: { invalidateQueries },
    routeState: {
      params: {} as { playlistId?: string },
      search: {
        search: "",
        artists: [] as string[],
        genres: [] as string[],
        year: undefined as string | undefined,
      },
    },
    playbackState: {
      currentTrack: {
        id: "track-a",
        title: "Трек А",
        artist: "Артист",
        favorite: false,
      },
      selectTrack: vi.fn(),
      setQueue: vi.fn(),
    },
    matchMediaState: {
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    },
  };
});

vi.mock("@tanstack/react-query", async (importOriginal) => {
  const actual = await importOriginal<typeof ReactQuery>();
  return {
    ...actual,
    useQueryClient: () => mocks.queryClient,
  };
});

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof ReactRouter>();
  return {
    ...actual,
    useParams: () => mocks.routeState.params,
    useSearch: () => mocks.routeState.search,
    Link: ({
      children,
      to,
      search: _search,
      params: _params,
      ...rest
    }: MockLinkProps) => {
      void _search;
      void _params;
      return (
        <a href={to ?? "#"} {...rest}>
          {children}
        </a>
      );
    },
  };
});

vi.mock("@/widgets/player-bar", () => ({
  toPlayerBarTrack: (track: unknown) => track,
  usePlaybackStore: (
    selector: (state: typeof mocks.playbackState) => unknown,
  ) => selector(mocks.playbackState),
}));

vi.mock("@/widgets/playlists", () => ({
  PlaylistsPanel: ({ layout }: { layout: "desktop" | "mobile" }) => (
    <div data-testid="playlists-panel" data-layout={layout} />
  ),
  usePlaylistsQuery: mocks.playlistsQuery,
  usePlaylistQuery: mocks.playlistQuery,
}));

vi.mock("@/widgets/tracks-catalog", () => ({
  parkSlicedTracksListPages: mocks.parkSlicedTracksListPages,
  parkTracksListPageOrphans: mocks.parkTracksListPageOrphans,
  prefetchTracksList: mocks.prefetchTracksList,
  usePotentialTracksQuery: mocks.potentialTracksQuery,
  useTracksListQuery: mocks.tracksListQuery,
}));

vi.mock("@/features/toggle-track-favorite", () => ({
  useFavoriteSellerSkuIdsQuery: mocks.favoriteIdsQuery,
}));

vi.mock("@/widgets/tracks-filters", () => ({
  TracksFiltersPanel: ({ className }: TracksFiltersPanelProps) => (
    <div data-testid="tracks-filters" data-class-name={className} />
  ),
}));

vi.mock("@/widgets/tracks-table", () => ({
  TracksTable: ({
    tracks,
    placeholderIds,
    isPending,
    isFetchingNextPage,
    isPlaceholderData,
    isRevalidating,
    activeTrackId,
    onTrackSelect,
    onEndReached,
  }: TracksTableProps) => (
    <div
      data-testid="tracks-table"
      data-tracks={JSON.stringify(tracks.map((track) => track.id))}
      data-favorites={JSON.stringify(
        tracks.map((track) => [track.id, track.favorite]),
      )}
      data-placeholder-ids={JSON.stringify([...(placeholderIds ?? [])])}
      data-pending={String(Boolean(isPending))}
      data-fetching-next={String(Boolean(isFetchingNextPage))}
      data-placeholder-data={String(Boolean(isPlaceholderData))}
      data-revalidating={String(Boolean(isRevalidating))}
      data-active-track-id={activeTrackId ?? ""}
    >
      <button
        type="button"
        data-testid="tracks-end-reached"
        onClick={() => onEndReached?.()}
      >
        Конец
      </button>
      <button
        type="button"
        data-testid="tracks-select-first"
        onClick={() => {
          if (tracks[0]) onTrackSelect?.(tracks[0]);
        }}
      >
        Выбрать
      </button>
    </div>
  ),
}));

const trackA: Track = {
  id: "track-a",
  title: "Трек А",
  artist: "Артист",
  album: "Альбом",
  favorite: false,
  duration: "3:00",
};

const trackB: Track = {
  id: "track-b",
  title: "Трек Б",
  artist: "Другой артист",
  album: "Другой альбом",
  favorite: false,
  duration: "4:00",
};

const trackC: Track = {
  id: "track-c",
  title: "Трек В",
  artist: "Третий артист",
  album: "Третий альбом",
  favorite: false,
};

function tracksResult(overrides: Record<string, unknown> = {}) {
  return {
    data: [trackA, trackB],
    error: null,
    fetchNextPage: mocks.fetchNextPage,
    hasNextPage: false,
    isError: false,
    isFetchingNextPage: false,
    isPending: false,
    isPlaceholderData: false,
    refetch: mocks.refetchTracks,
    ...overrides,
  };
}

function playlistResult(overrides: Record<string, unknown> = {}) {
  return {
    data: undefined,
    isError: false,
    isSuccess: false,
    refetch: mocks.refetchPlaylist,
    ...overrides,
  };
}

function table() {
  return screen.getByTestId("tracks-table");
}

function tableTracks() {
  return JSON.parse(table().dataset.tracks ?? "null") as string[];
}

function tableFavorites() {
  return JSON.parse(table().dataset.favorites ?? "null") as [string, boolean][];
}

beforeEach(() => {
  vi.clearAllMocks();

  mocks.routeState.params = {};
  mocks.routeState.search = {
    search: "",
    artists: [],
    genres: [],
    year: undefined,
  };
  mocks.playbackState.currentTrack.id = "track-a";
  mocks.matchMediaState.matches = false;

  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn((query: string) => ({
      get matches() {
        return mocks.matchMediaState.matches;
      },
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: mocks.matchMediaState.addEventListener,
      removeEventListener: mocks.matchMediaState.removeEventListener,
      dispatchEvent: vi.fn(),
    })),
  });

  mocks.tracksListQuery.mockReturnValue(tracksResult());
  mocks.potentialTracksQuery.mockReturnValue({ data: [] });
  mocks.playlistsQuery.mockReturnValue({ data: [] });
  mocks.playlistQuery.mockReturnValue(playlistResult());
  mocks.favoriteIdsQuery.mockReturnValue({ data: undefined });
  mocks.parkSlicedTracksListPages.mockReturnValue(["track-a"]);
  mocks.refetchTracks.mockResolvedValue(undefined);
  mocks.refetchPlaylist.mockResolvedValue(undefined);
});

describe("TracksPage", () => {
  it("рендерит фильтры и таблицу, передавая в неё треки каталога", async () => {
    render(<TracksPage />);

    expect(screen.getByTestId("tracks-filters")).toHaveAttribute(
      "data-class-name",
      "mb-0 min-[1300px]:mb-[51px]",
    );
    expect(tableTracks()).toEqual(["track-a", "track-b"]);
    expect(table()).toHaveAttribute("data-pending", "false");
    expect(table()).toHaveAttribute("data-fetching-next", "false");

    await waitFor(() => {
      expect(mocks.playbackState.setQueue).toHaveBeenCalledWith([
        trackA,
        trackB,
      ]);
    });
  });

  it("для playlistId берёт активный плейлист из usePlaylistQuery и его skuIds", () => {
    mocks.routeState.params = { playlistId: "playlist-1" };
    mocks.routeState.search = {
      search: "  ритм ",
      artists: ["ignored-artist"],
      genres: ["ignored-genre"],
      year: "1999",
    };
    mocks.playlistQuery.mockReturnValue(
      playlistResult({
        data: {
          id: "playlist-1",
          title: "Мой плейлист",
          skuIds: ["sku-1", "sku-2"],
        },
        isSuccess: true,
      }),
    );

    render(<TracksPage />);

    expect(mocks.playlistQuery).toHaveBeenCalledWith("playlist-1");
    expect(
      screen.getByRole("heading", { name: "Мой плейлист" }),
    ).toBeInTheDocument();

    const expectedParams = {
      artists: [],
      genres: [],
      search: "ритм",
      playlistSkuIds: ["sku-1", "sku-2"],
    };
    expect(mocks.tracksListQuery).toHaveBeenCalledWith(expectedParams, true);
    expect(mocks.potentialTracksQuery).toHaveBeenCalledWith(expectedParams);

    expect(screen.queryByTestId("tracks-filters")).not.toBeInTheDocument();
    expect(screen.queryByTestId("playlists-panel")).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Вернуться назад" }),
    ).toHaveAttribute("href", "/");
  });

  it("подставляет плейлист из списка, если детальный запрос ещё без данных", () => {
    mocks.routeState.params = { playlistId: "playlist-2" };
    mocks.playlistsQuery.mockReturnValue({
      data: [
        {
          id: "playlist-2",
          title: "Плейлист из списка",
          skuIds: ["sku-9"],
        },
      ],
    });

    render(<TracksPage />);

    expect(
      screen.getByRole("heading", { name: "Плейлист из списка" }),
    ).toBeInTheDocument();
    expect(mocks.tracksListQuery).toHaveBeenCalledWith(
      expect.objectContaining({ playlistSkuIds: ["sku-9"] }),
      true,
    );
  });

  it("передаёт в useTracksListQuery поиск, артистов, жанры и год", () => {
    mocks.routeState.search = {
      search: "  кино ",
      artists: ["artist-1"],
      genres: ["genre-1"],
      year: "1987",
    };

    render(<TracksPage />);

    expect(mocks.tracksListQuery).toHaveBeenCalledWith(
      {
        artists: ["artist-1"],
        genres: ["genre-1"],
        search: "кино",
        year: "1987",
      },
      true,
    );
    expect(screen.getByRole("heading", { name: "Треки" })).toBeInTheDocument();
  });

  it("кнопка обновления паркует страницы, перезапрашивает треки и снимает блокировку", async () => {
    let resolveRefetch: (() => void) | undefined;
    mocks.refetchTracks.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveRefetch = resolve;
        }),
    );
    render(<TracksPage />);

    const button = screen.getByRole("button", { name: "Обновить треки" });
    fireEvent.click(button);

    await waitFor(() => {
      expect(mocks.parkSlicedTracksListPages).toHaveBeenCalledWith(
        mocks.queryClient,
        {
          artists: [],
          genres: [],
          search: "",
        },
      );
    });
    expect(mocks.refetchTracks).toHaveBeenCalledTimes(1);
    expect(button).toBeDisabled();
    expect(mocks.parkTracksListPageOrphans).not.toHaveBeenCalled();

    act(() => {
      resolveRefetch?.();
    });

    await waitFor(() => {
      expect(button).toBeEnabled();
    });
    expect(mocks.parkTracksListPageOrphans).toHaveBeenCalledWith(
      mocks.queryClient,
      expect.objectContaining({ search: "" }),
      ["track-a"],
    );
  });

  it("при playlistId обновляет и треки, и плейлист", async () => {
    mocks.routeState.params = { playlistId: "playlist-1" };
    mocks.playlistQuery.mockReturnValue(
      playlistResult({
        data: { id: "playlist-1", title: "Плейлист", skuIds: [] },
        isSuccess: true,
      }),
    );
    render(<TracksPage />);

    fireEvent.click(screen.getByRole("button", { name: "Обновить треки" }));

    await waitFor(() => {
      expect(mocks.refetchTracks).toHaveBeenCalledTimes(1);
      expect(mocks.refetchPlaylist).toHaveBeenCalledTimes(1);
      expect(mocks.parkTracksListPageOrphans).toHaveBeenCalledTimes(1);
    });
  });

  it("догружает следующую страницу через onEndReached при hasNextPage", () => {
    mocks.tracksListQuery.mockReturnValue(
      tracksResult({ hasNextPage: true, isFetchingNextPage: false }),
    );
    render(<TracksPage />);

    fireEvent.click(screen.getByTestId("tracks-end-reached"));

    expect(mocks.fetchNextPage).toHaveBeenCalledTimes(1);
    expect(table()).toHaveAttribute("data-fetching-next", "false");
  });

  it("не догружает, если следующей страницы нет или загрузка идёт", () => {
    const first = render(<TracksPage />);
    fireEvent.click(screen.getByTestId("tracks-end-reached"));
    expect(mocks.fetchNextPage).not.toHaveBeenCalled();
    first.unmount();

    mocks.tracksListQuery.mockReturnValue(
      tracksResult({ hasNextPage: true, isFetchingNextPage: true }),
    );
    render(<TracksPage />);
    fireEvent.click(screen.getByTestId("tracks-end-reached"));
    expect(mocks.fetchNextPage).not.toHaveBeenCalled();
    expect(table()).toHaveAttribute("data-fetching-next", "true");
  });

  it("отмечает избранные треки по данным useFavoriteSellerSkuIdsQuery", () => {
    mocks.favoriteIdsQuery.mockReturnValue({ data: ["track-a"] });
    render(<TracksPage />);

    expect(tableFavorites()).toEqual([
      ["track-a", true],
      ["track-b", false],
    ]);
  });

  it("добавляет potential-хвост без дублей при догрузке избранного", () => {
    mocks.favoriteIdsQuery.mockReturnValue({
      data: ["track-a", "track-c"],
    });
    mocks.potentialTracksQuery.mockReturnValue({
      data: [trackA, trackC],
    });
    mocks.tracksListQuery.mockReturnValue(
      tracksResult({ hasNextPage: true, isFetchingNextPage: true }),
    );
    render(<TracksPage />);

    expect(tableTracks()).toEqual(["track-a", "track-b", "track-c"]);
    expect(tableFavorites()).toEqual([
      ["track-a", true],
      ["track-b", false],
      ["track-c", true],
    ]);
    expect(table()).toHaveAttribute(
      "data-placeholder-ids",
      JSON.stringify(["track-c"]),
    );
    expect(mocks.playbackState.setQueue).toHaveBeenLastCalledWith([
      { ...trackA, favorite: true },
      trackB,
    ]);
  });

  it("в режиме placeholderData считает placeholderIds по каноническим трекам", () => {
    mocks.tracksListQuery.mockReturnValue(
      tracksResult({ isPlaceholderData: true, isPending: true }),
    );
    render(<TracksPage />);

    expect(table()).toHaveAttribute("data-pending", "true");
    expect(table()).toHaveAttribute("data-placeholder-data", "true");
    expect(table()).toHaveAttribute(
      "data-placeholder-ids",
      JSON.stringify(["track-a", "track-b"]),
    );
  });

  it("передаёт активный трек и выбор строки в плеер", () => {
    mocks.playbackState.currentTrack.id = "track-b";
    render(<TracksPage />);

    expect(table()).toHaveAttribute("data-active-track-id", "track-b");

    fireEvent.click(screen.getByTestId("tracks-select-first"));
    expect(mocks.playbackState.selectTrack).toHaveBeenCalledWith(trackA);
  });

  it("при широком экране показывает desktop-панель плейлистов", () => {
    mocks.matchMediaState.matches = true;
    render(<TracksPage />);

    expect(screen.getByTestId("playlists-panel")).toHaveAttribute(
      "data-layout",
      "desktop",
    );
  });

  it("при узком экране показывает mobile-панель и снимает слушатель media", () => {
    const { unmount } = render(<TracksPage />);

    expect(screen.getByTestId("playlists-panel")).toHaveAttribute(
      "data-layout",
      "mobile",
    );
    expect(mocks.matchMediaState.addEventListener).toHaveBeenCalledWith(
      "change",
      expect.any(Function),
    );

    mocks.matchMediaState.matches = true;
    act(() => {
      const handler = mocks.matchMediaState.addEventListener.mock
        .calls[0]?.[1] as (() => void) | undefined;
      handler?.();
    });
    expect(screen.getByTestId("playlists-panel")).toHaveAttribute(
      "data-layout",
      "desktop",
    );

    unmount();

    expect(mocks.matchMediaState.removeEventListener).toHaveBeenCalledWith(
      "change",
      expect.any(Function),
    );
  });

  it("показывает текст ошибки и позволяет повторить загрузку", async () => {
    mocks.tracksListQuery.mockReturnValue(
      tracksResult({
        data: [],
        error: new Error("сеть недоступна"),
        isError: true,
      }),
    );
    render(<TracksPage />);

    expect(
      screen.getByText("Не удалось загрузить треки: сеть недоступна"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Обновить треки" }));

    await waitFor(() => {
      expect(mocks.refetchTracks).toHaveBeenCalledTimes(1);
    });
    expect(mocks.parkTracksListPageOrphans).toHaveBeenCalled();
  });

  it("без Error в ошибке показывает общий текст", () => {
    mocks.tracksListQuery.mockReturnValue(
      tracksResult({ data: [], error: "boom", isError: true }),
    );
    render(<TracksPage />);

    expect(screen.getByText("Не удалось загрузить треки")).toBeInTheDocument();
  });

  it("при отсутствующем плейлисте не рендерит таблицу и ошибку загрузки", () => {
    mocks.routeState.params = { playlistId: "missing" };
    mocks.playlistQuery.mockReturnValue(
      playlistResult({ data: undefined, isError: true, isSuccess: false }),
    );
    mocks.tracksListQuery.mockReturnValue(
      tracksResult({ data: [], isError: true, error: new Error("нет") }),
    );
    render(<TracksPage />);

    expect(screen.getByText("Плейлист не найден")).toBeInTheDocument();
    expect(screen.queryByTestId("tracks-table")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Не удалось загрузить треки: нет"),
    ).not.toBeInTheDocument();
  });

  it("блокирует обновление на время первоначальной загрузки", () => {
    mocks.tracksListQuery.mockReturnValue(
      tracksResult({ data: [], isPending: true }),
    );
    render(<TracksPage />);

    expect(
      screen.getByRole("button", { name: "Обновить треки" }),
    ).toBeDisabled();
    expect(table()).toHaveAttribute("data-pending", "true");
  });

  it("префетчит каталог при наведении и фокусе на ссылку назад", () => {
    mocks.routeState.params = { playlistId: "playlist-1" };
    mocks.routeState.search = {
      search: "  кино ",
      artists: [],
      genres: [],
      year: undefined,
    };
    mocks.playlistQuery.mockReturnValue(
      playlistResult({
        data: { id: "playlist-1", title: "Плейлист", skuIds: [] },
        isSuccess: true,
      }),
    );
    render(<TracksPage />);

    const link = screen.getByRole("link", { name: "Вернуться назад" });
    fireEvent.mouseEnter(link);
    fireEvent.focus(link);

    expect(mocks.prefetchTracksList).toHaveBeenCalledTimes(2);
    expect(mocks.prefetchTracksList).toHaveBeenCalledWith(mocks.queryClient, {
      search: "кино",
      artists: [],
      genres: [],
    });
  });
});
