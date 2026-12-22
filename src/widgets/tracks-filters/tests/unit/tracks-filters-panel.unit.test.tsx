import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { renderWithProviders } from "@/shared/tests";

import {
  usePotentialFilterOptionsQuery,
  useTrackFilterOptionsQuery,
} from "../../api/track-filters.query";
import { TracksFiltersPanel } from "../../ui/TracksFiltersPanel";

vi.hoisted(() => vi.resetModules());

vi.mock("../../api/track-filters.query", () => ({
  usePotentialFilterOptionsQuery: vi.fn(),
  useTrackFilterOptionsQuery: vi.fn(),
}));

const mockedTrackFilterQuery = vi.mocked(useTrackFilterOptionsQuery);
const mockedPotentialQuery = vi.mocked(usePotentialFilterOptionsQuery);

const artistOptions = [
  { value: "artist-1", label: "Артист А" },
  { value: "artist-2", label: "Артист Б" },
];
const genreOptions = [
  { value: "genre-1", label: "Рок" },
  { value: "genre-2", label: "Поп" },
];

function mockQueries({
  artists = artistOptions,
  genres = genreOptions,
  pending = false,
  potentialArtists = [] as { value: string; label: string }[],
  potentialGenres = [] as { value: string; label: string }[],
} = {}) {
  mockedTrackFilterQuery.mockImplementation(((kind: string) => ({
    data: kind === "artists" ? artists : genres,
    error: null,
    fetchNextPage: vi.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
    isPending: pending,
  })) as unknown as typeof useTrackFilterOptionsQuery);
  mockedPotentialQuery.mockImplementation(((kind: string) => ({
    data: kind === "artists" ? potentialArtists : potentialGenres,
  })) as unknown as typeof usePotentialFilterOptionsQuery);
}

const originalMatchMedia = window.matchMedia;
const originalIntersectionObserver = globalThis.IntersectionObserver;

class MockIntersectionObserver implements IntersectionObserver {
  readonly root = null;
  readonly rootMargin = "";
  readonly scrollMargin = "";
  readonly thresholds: ReadonlyArray<number> = [];
  disconnect() {}
  observe() {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
  unobserve() {}
}

describe("TracksFiltersPanel", () => {
  beforeAll(() => {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
    Object.defineProperty(globalThis, "IntersectionObserver", {
      writable: true,
      configurable: true,
      value: MockIntersectionObserver,
    });
  });

  afterAll(() => {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: originalMatchMedia,
    });
    Object.defineProperty(globalThis, "IntersectionObserver", {
      writable: true,
      configurable: true,
      value: originalIntersectionObserver,
    });
  });

  beforeEach(() => {
    mockQueries();
  });

  it("рендерит панель инструментов с подписью и тремя триггерами", async () => {
    renderWithProviders(<TracksFiltersPanel />);

    expect(await screen.findAllByRole("toolbar")).toHaveLength(2);
    expect(screen.getAllByText("Искать по:")).toHaveLength(2);
    expect(
      screen.getAllByRole("button", { name: "Выбрать исполнителя" }),
    ).toHaveLength(2);
    expect(
      screen.getAllByRole("button", {
        name: "Выбрать порядок по году выпуска",
      }),
    ).toHaveLength(2);
    expect(
      screen.getAllByRole("button", { name: "Выбрать жанр" }),
    ).toHaveLength(2);
  });

  it("поддерживает пользовательскую подпись панели", async () => {
    renderWithProviders(<TracksFiltersPanel label="Фильтровать по:" />);

    expect(await screen.findAllByText("Фильтровать по:")).toHaveLength(2);
  });

  it("выставляет aria-busy, пока опции загружаются", async () => {
    mockQueries({ pending: true });
    renderWithProviders(<TracksFiltersPanel />);

    for (const toolbar of await screen.findAllByRole("toolbar")) {
      expect(toolbar).toHaveAttribute("aria-busy", "true");
    }
  });

  it("снимает aria-busy после загрузки опций", async () => {
    renderWithProviders(<TracksFiltersPanel />);

    for (const toolbar of await screen.findAllByRole("toolbar")) {
      expect(toolbar).toHaveAttribute("aria-busy", "false");
    }
  });

  it("выбирает исполнителя и обновляет подпись триггера", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TracksFiltersPanel />);

    const triggers = await screen.findAllByRole("button", {
      name: "Выбрать исполнителя",
    });
    await user.click(triggers[0]!);
    await user.click(
      await screen.findByRole("menuitemcheckbox", { name: "Артист А" }),
    );
    await user.keyboard("{Escape}");

    await waitFor(() => {
      expect(
        screen.getAllByRole("button", {
          name: "Выбрать исполнителя, 1 в наборе",
        }),
      ).toHaveLength(2);
    });
  });

  it("снимает выбранного исполнителя повторным кликом", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TracksFiltersPanel />, {
      initialEntry: "/?artists=artist-1&artists=artist-2",
    });

    const triggers = await screen.findAllByRole("button", {
      name: "Выбрать исполнителя, 2 в наборе",
    });
    expect(triggers).toHaveLength(2);

    await user.click(triggers[0]!);
    await user.click(
      await screen.findByRole("menuitemcheckbox", { name: "Артист А" }),
    );
    await user.keyboard("{Escape}");

    await waitFor(() => {
      expect(
        screen.getAllByRole("button", {
          name: "Выбрать исполнителя, 1 в наборе",
        }),
      ).toHaveLength(2);
    });
  });

  it("показывает выбранные жанры в подписи триггера", async () => {
    renderWithProviders(<TracksFiltersPanel />, {
      initialEntry: "/?genres=genre-1&genres=genre-2",
    });

    expect(
      await screen.findAllByRole("button", {
        name: "Выбрать жанр, 2 в наборе",
      }),
    ).toHaveLength(2);
  });

  it("сбрасывает выбранный год повторным кликом по пункту", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TracksFiltersPanel />, {
      initialEntry: "/?year=newer",
    });

    const triggers = await screen.findAllByRole("button", {
      name: "Выбрать порядок по году выпуска",
    });
    await user.click(triggers[0]!);
    const selectedItem = await screen.findByRole("menuitemradio", {
      name: "Более новые",
    });
    expect(selectedItem).toHaveAttribute("aria-checked", "true");

    await user.click(selectedItem);

    await waitFor(() => {
      expect(
        screen.getByRole("menuitemradio", { name: "Более новые" }),
      ).toHaveAttribute("aria-checked", "false");
    });
  });

  it("подмешивает потенциальные опции как приглушённые пункты", async () => {
    const user = userEvent.setup();
    mockQueries({
      potentialArtists: [{ value: "artist-x", label: "Артист Потенциальный" }],
    });
    renderWithProviders(<TracksFiltersPanel />);

    const triggers = await screen.findAllByRole("button", {
      name: "Выбрать исполнителя",
    });
    await user.click(triggers[0]!);

    const staleItem = await screen.findByRole("menuitemcheckbox", {
      name: "Артист Потенциальный",
    });
    expect(staleItem.parentElement).toHaveClass("opacity-80");
    expect(staleItem.querySelector("[data-stale-refetch]")).not.toBeNull();
  });

  it("мобильные триггеры помечены как меню с aria-haspopup", async () => {
    renderWithProviders(<TracksFiltersPanel />);

    const triggers = await screen.findAllByRole("button", {
      name: "Выбрать исполнителя",
    });
    const mobileArtistTrigger = triggers.find(
      (el) => el.getAttribute("aria-haspopup") === "menu",
    );
    expect(mobileArtistTrigger).toBeTruthy();
  });
});
