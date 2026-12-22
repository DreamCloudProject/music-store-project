import type * as ReactVirtual from "@tanstack/react-virtual";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Track } from "@/entities/track";

import { TracksTable, type TracksTableProps } from "../../ui/TracksTable";

const mocks = vi.hoisted(() => ({
  useWindowVirtualizer: vi.fn(),
}));

vi.mock("@tanstack/react-virtual", async (importOriginal) => {
  const actual = await importOriginal<typeof ReactVirtual>();
  return {
    ...actual,
    useWindowVirtualizer: mocks.useWindowVirtualizer,
  };
});

vi.mock("@/features/toggle-track-favorite", () => ({
  TrackFavoriteToggle: ({ trackId }: { trackId: string }) => (
    <button type="button" data-testid={`fav-${trackId}`}>
      Избранное
    </button>
  ),
}));

/** Мокает виртуализатор: count берётся из аргументов вызова компонентом. */
function mockVirtualizer(count: number, visible: number = count) {
  mocks.useWindowVirtualizer.mockImplementation(
    (options: { count: number }) => {
      const total = options.count;
      const length = Math.min(total, visible);
      return {
        getVirtualItems: () =>
          Array.from({ length }, (_, index) => ({
            index,
            key: String(index),
            start: index * 72,
          })),
        getTotalSize: () => total * 72,
        measureElement: () => {},
        options: { scrollMargin: 0 },
      };
    },
  );
}

function makeTrack(overrides: Partial<Track> = {}): Track {
  return {
    id: "track-1",
    title: "Песня один",
    artist: "Исполнитель один",
    album: "Альбом один",
    duration: "3:21",
    favorite: false,
    ...overrides,
  };
}

type SetupProps = Partial<TracksTableProps> & { tracks?: Track[] };

function setup(props: SetupProps = {}) {
  const onTrackSelect = vi.fn();
  const onEndReached = vi.fn();

  render(
    <TracksTable
      tracks={props.tracks ?? []}
      onTrackSelect={onTrackSelect}
      onEndReached={onEndReached}
      {...props}
    />,
  );

  return { onTrackSelect, onEndReached };
}

function getPlayButton(track: Track) {
  return screen.getByRole("button", {
    name: `Играть ${track.title} — ${track.artist}`,
  });
}

function getRow(button: HTMLElement) {
  const row = button.closest('[role="row"]');
  if (!(row instanceof HTMLElement)) {
    throw new Error("Не найден ряд таблицы для кнопки");
  }
  return row;
}

describe("TracksTable", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("рендерит заголовки колонок и строки треков с названиями", () => {
    mockVirtualizer(1);
    const track = makeTrack();

    setup({ tracks: [track] });

    const headers = screen.getAllByRole("columnheader");
    expect(headers[0]).toHaveTextContent("Трек");
    expect(headers[1]).toHaveTextContent("Исполнитель");
    expect(headers[2]).toHaveTextContent("Альбом");
    expect(screen.getByText("Длительность")).toBeInTheDocument();

    expect(screen.getByText(track.title)).toBeInTheDocument();
    expect(screen.getByText(track.artist)).toBeInTheDocument();
    expect(screen.getByText(track.album)).toBeInTheDocument();
    expect(screen.getByText(track.duration ?? "")).toBeInTheDocument();
    expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "false");
  });

  it("при isPending рендерит только скелетоны и ставит aria-busy", () => {
    mockVirtualizer(10);

    setup({ tracks: [makeTrack()], isPending: true });

    expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByText("Песня один")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Играть/ }),
    ).not.toBeInTheDocument();
    // Шапка + 10 скелетон-рядов (хвост из 10 при isPending).
    expect(screen.getAllByRole("row")).toHaveLength(11);
  });

  it("клик по ячейке строки выбирает трек, клик в ячейке избранного — нет", () => {
    mockVirtualizer(1);
    const track = makeTrack();
    const { onTrackSelect } = setup({ tracks: [track] });

    fireEvent.click(getPlayButton(track));
    expect(onTrackSelect).toHaveBeenCalledTimes(1);
    expect(onTrackSelect).toHaveBeenCalledWith(track);

    const favButton = screen.getByTestId(`fav-${track.id}`);
    const favCell = favButton.parentElement;
    if (!(favCell instanceof HTMLElement)) {
      throw new Error("Не найдена ячейка избранного");
    }
    fireEvent.click(favCell);
    expect(onTrackSelect).toHaveBeenCalledTimes(1);
  });

  it("Enter и Space в onKeyDown выбирают трек, другие клавиши — нет", () => {
    mockVirtualizer(1);
    const track = makeTrack();
    const { onTrackSelect } = setup({ tracks: [track] });

    const button = getPlayButton(track);

    fireEvent.keyDown(button, { key: "Enter" });
    expect(onTrackSelect).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(button, { key: " " });
    expect(onTrackSelect).toHaveBeenCalledTimes(2);

    fireEvent.keyDown(button, { key: "Escape" });
    fireEvent.keyDown(button, { key: "a" });
    expect(onTrackSelect).toHaveBeenCalledTimes(2);
  });

  it("помечает активный трек через aria-pressed=true", () => {
    mockVirtualizer(2);
    const first = makeTrack();
    const second = makeTrack({ id: "track-2", title: "Песня два" });

    setup({ tracks: [first, second], activeTrackId: second.id });

    expect(getPlayButton(first)).toHaveAttribute("aria-pressed", "false");
    expect(getPlayButton(second)).toHaveAttribute("aria-pressed", "true");
  });

  it("вызывает onEndReached, когда последний ряд близок к концу списка", () => {
    mockVirtualizer(5);
    const tracks = [
      makeTrack(),
      makeTrack({ id: "track-2" }),
      makeTrack({ id: "track-3" }),
      makeTrack({ id: "track-4" }),
      makeTrack({ id: "track-5" }),
    ];
    const { onEndReached } = setup({ tracks });

    expect(onEndReached).toHaveBeenCalledTimes(1);
  });

  it("не вызывает onEndReached, пока конец списка далеко", () => {
    // 20 рядов всего, виртуализировано только 12: lastIndex = 11 < 20 - 3.
    mockVirtualizer(20, 12);
    const tracks = Array.from({ length: 20 }, (_, index) =>
      makeTrack({ id: `track-${index + 1}` }),
    );
    const { onEndReached } = setup({ tracks });

    expect(onEndReached).not.toHaveBeenCalled();
  });

  it("помечает строки из placeholderIds как строки-заглушки", () => {
    mockVirtualizer(2);
    const first = makeTrack();
    const second = makeTrack({ id: "track-2", title: "Песня два" });

    setup({
      tracks: [first, second],
      placeholderIds: new Set([first.id]),
    });

    const placeholderRow = getRow(getPlayButton(first));
    expect(placeholderRow.className).toContain("opacity-80");

    const normalRow = getRow(getPlayButton(second));
    expect(normalRow.className).not.toContain("opacity-80");
  });
});
