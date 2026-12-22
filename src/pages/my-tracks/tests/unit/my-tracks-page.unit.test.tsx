import type * as ReactQuery from "@tanstack/react-query";
import type * as ReactRouter from "@tanstack/react-router";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MyTracksPage } from "../../ui/MyTracksPage";

const { mocks, state } = vi.hoisted(() => ({
  mocks: {
    useQueries: vi.fn(),
    useQuery: vi.fn(),
    useQueryClient: vi.fn(),
    useFavoriteSellerSkuIdsQuery: vi.fn(),
    useSearch: vi.fn(),
    mapCmsTrack: vi.fn(),
    toPlayerBarTrack: vi.fn(),
    selectTrack: vi.fn(),
    setQueue: vi.fn(),
    missingTracksQueryOptions: vi.fn(),
  },
  state: {
    username: "alice" as string,
    urlSearch: "",
  },
}));

vi.mock("@tanstack/react-query", async (importOriginal) => {
  const actual = await importOriginal<typeof ReactQuery>();
  return {
    ...actual,
    useQueries: mocks.useQueries,
    useQuery: mocks.useQuery,
    useQueryClient: mocks.useQueryClient,
  };
});

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof ReactRouter>();
  return { ...actual, useSearch: mocks.useSearch };
});

vi.mock("@/features/auth", () => ({
  useAuthStore: (selector: (value: { session: unknown }) => unknown) =>
    selector({ session: { username: state.username } }),
}));

vi.mock("@/features/toggle-track-favorite", () => ({
  useFavoriteSellerSkuIdsQuery: mocks.useFavoriteSellerSkuIdsQuery,
}));

vi.mock("@/entities/track", () => ({
  mapCmsTrack: mocks.mapCmsTrack,
}));

vi.mock("@/widgets/player-bar", () => ({
  usePlaybackStore: (selector: (value: unknown) => unknown) =>
    selector({
      currentTrack: { id: "current-1" },
      selectTrack: mocks.selectTrack,
      setQueue: mocks.setQueue,
    }),
  toPlayerBarTrack: mocks.toPlayerBarTrack,
}));

vi.mock("@/widgets/tracks-catalog", () => ({
  missingTracksQueryOptions: mocks.missingTracksQueryOptions,
}));

vi.mock("@/widgets/tracks-table", () => ({
  TracksTable: (props: {
    tracks: Array<{ id: string; title: string }>;
    isPending?: boolean;
    pendingRowCount?: number;
    activeTrackId?: string;
    onTrackSelect?: (track: { id: string }) => void;
  }) => (
    <div
      data-testid="tracks-table"
      data-track-ids={props.tracks.map((track) => track.id).join(",")}
      data-pending={String(Boolean(props.isPending))}
      data-pending-rows={String(props.pendingRowCount ?? 0)}
      data-active={props.activeTrackId ?? ""}
    >
      {props.tracks.map((track) => (
        <button
          key={track.id}
          type="button"
          data-testid={`track-${track.id}`}
          onClick={() => props.onTrackSelect?.(track)}
        >
          {track.title}
        </button>
      ))}
    </div>
  ),
}));

const cmsItem = (id: string) => ({
  id,
  title: `Трек ${id}`,
  artist: "Исполнитель",
  album: "Альбом",
});

function setupIdsQuery(result: {
  data?: string[];
  isPending?: boolean;
  isSuccess?: boolean;
  isError?: boolean;
}) {
  mocks.useFavoriteSellerSkuIdsQuery.mockReturnValue({
    data: result.data,
    isPending: result.isPending ?? false,
    isSuccess: result.isSuccess ?? true,
    isError: result.isError ?? false,
  });
}

function setupById(items: Array<{ id: string } | undefined>) {
  mocks.useQueries.mockReturnValue(
    items.map((item) => ({ data: item ?? null })),
  );
}

describe("MyTracksPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.username = "alice";
    state.urlSearch = "";
    mocks.useQueryClient.mockReturnValue({
      getQueryData: vi.fn(() => undefined),
    });
    mocks.useSearch.mockImplementation(() => ({ search: state.urlSearch }));
    mocks.mapCmsTrack.mockImplementation((item: { id: string }) => ({
      id: item.id,
      title: `Трек ${item.id}`,
      artist: "Исполнитель",
      album: "Альбом",
    }));
    mocks.toPlayerBarTrack.mockImplementation(
      (track: { id: string; title: string }) => ({
        id: track.id,
        title: track.title,
      }),
    );
    mocks.missingTracksQueryOptions.mockReturnValue({ queryKey: ["missing"] });
    mocks.useQuery.mockReturnValue({
      data: undefined,
      isPending: false,
      isError: false,
    });
    setupIdsQuery({ data: [] });
    setupById([]);
  });

  it("пустое избранное показывает сообщение и не рендерит таблицу", () => {
    setupIdsQuery({ data: [], isSuccess: true });
    setupById([]);

    render(<MyTracksPage />);

    expect(screen.getByText("Пока нет избранных треков")).toBeInTheDocument();
    expect(screen.queryByTestId("tracks-table")).toBeNull();
  });

  it("рендерит избранные треки и помечает их как избранные", () => {
    setupIdsQuery({ data: ["t1", "t2"], isSuccess: true });
    setupById([cmsItem("t1"), cmsItem("t2")]);

    render(<MyTracksPage />);

    const table = screen.getByTestId("tracks-table");
    expect(table).toHaveAttribute("data-track-ids", "t1,t2");
    expect(screen.getByTestId("track-t1")).toHaveTextContent("Трек t1");
  });

  it("ошибка загрузки избранного показывает сообщение об ошибке", () => {
    setupIdsQuery({ data: undefined, isSuccess: false, isError: true });

    render(<MyTracksPage />);

    expect(
      screen.getByText("Не удалось загрузить избранное"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Пока нет избранных треков")).toBeNull();
  });

  it("состояние загрузки при пустом избранном рендерит таблицу как pending", () => {
    setupIdsQuery({ data: undefined, isPending: true, isSuccess: false });
    setupById([]);

    render(<MyTracksPage />);

    const table = screen.getByTestId("tracks-table");
    expect(table).toHaveAttribute("data-pending", "true");
  });

  it("фильтрует треки по строке поиска из URL", () => {
    state.urlSearch = "трек t1";
    setupIdsQuery({ data: ["t1", "t2"], isSuccess: true });
    setupById([cmsItem("t1"), cmsItem("t2")]);

    render(<MyTracksPage />);

    expect(screen.getByTestId("tracks-table")).toHaveAttribute(
      "data-track-ids",
      "t1",
    );
  });

  it("пустой результат поиска показывает «Ничего не найдено»", () => {
    state.urlSearch = "нет такого";
    setupIdsQuery({ data: ["t1"], isSuccess: true });
    setupById([cmsItem("t1")]);

    render(<MyTracksPage />);

    expect(screen.getByText("Ничего не найдено")).toBeInTheDocument();
    expect(screen.queryByTestId("tracks-table")).toBeNull();
  });

  it("незагруженные тела показываются как pending-строки", () => {
    setupIdsQuery({ data: ["t1", "t2"], isSuccess: true });
    setupById([cmsItem("t1"), undefined]);
    mocks.useQuery.mockReturnValue({
      data: undefined,
      isPending: false,
      isError: false,
    });

    render(<MyTracksPage />);

    const table = screen.getByTestId("tracks-table");
    expect(table).toHaveAttribute("data-track-ids", "t1");
    expect(table).toHaveAttribute("data-pending-rows", "1");
  });

  it("гидратация запускается только при успешной загрузке id", () => {
    setupIdsQuery({ data: ["t1"], isSuccess: true });
    setupById([undefined]);

    render(<MyTracksPage />);

    const options = mocks.useQuery.mock.calls[0][0] as { enabled: boolean };
    expect(options.enabled).toBe(true);
    expect(mocks.missingTracksQueryOptions).toHaveBeenCalledWith(
      expect.anything(),
      ["t1"],
      "alice",
    );
  });

  it("без сессии гидратация отключена", () => {
    state.username = "";
    setupIdsQuery({ data: ["t1"], isSuccess: true });
    setupById([undefined]);

    render(<MyTracksPage />);

    const options = mocks.useQuery.mock.calls[0][0] as { enabled: boolean };
    expect(options.enabled).toBe(false);
  });

  it("очередь плеера синхронизируется с загруженными треками", () => {
    setupIdsQuery({ data: ["t1"], isSuccess: true });
    setupById([cmsItem("t1")]);

    render(<MyTracksPage />);

    expect(mocks.setQueue).toHaveBeenCalledWith([
      { id: "t1", title: "Трек t1" },
    ]);
  });

  it("выбор трека передаёт его в плеер и передаёт активный трек в таблицу", () => {
    setupIdsQuery({ data: ["t1"], isSuccess: true });
    setupById([cmsItem("t1")]);

    render(<MyTracksPage />);

    expect(screen.getByTestId("tracks-table")).toHaveAttribute(
      "data-active",
      "current-1",
    );

    fireEvent.click(screen.getByTestId("track-t1"));

    expect(mocks.selectTrack).toHaveBeenCalledWith({
      id: "t1",
      title: "Трек t1",
    });
  });

  it("mapCmsTrack применяется к каждому загруженному треку", () => {
    setupIdsQuery({ data: ["t1"], isSuccess: true });
    setupById([cmsItem("t1")]);

    render(<MyTracksPage />);

    expect(mocks.mapCmsTrack).toHaveBeenCalledWith(cmsItem("t1"));
  });
});
