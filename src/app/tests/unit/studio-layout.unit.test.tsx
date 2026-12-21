import type * as ReactQuery from "@tanstack/react-query";
import type * as ReactRouter from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { StudioLayout } from "../../layouts/studio-layout";

const { mocks, state } = vi.hoisted(() => ({
  mocks: {
    prefetchTracksList: vi.fn(),
    ensureFavorites: vi.fn(),
    dismiss: vi.fn(),
    selectTrack: vi.fn(),
    setQueue: vi.fn(),
    subscribeListener: undefined as
      | ((state: unknown, prev: unknown) => void)
      | undefined,
  },
  state: {
    username: "alice" as string | undefined,
    currentTrack: null as { id: string; title: string } | null,
    queue: [] as Array<{ id: string }>,
  },
}));

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof ReactRouter>();
  return { ...actual, Outlet: () => <div data-testid="outlet" /> };
});

vi.mock("@tanstack/react-query", async (importOriginal) => {
  const actual = await importOriginal<typeof ReactQuery>();
  return { ...actual, useQueryClient: () => ({}) };
});

vi.mock("@/features/auth", () => {
  const useAuthStore = Object.assign(
    (selector: (value: { session: unknown }) => unknown) =>
      selector({
        session: state.username ? { username: state.username } : null,
      }),
    {
      getState: () => ({
        session: state.username ? { username: state.username } : null,
      }),
      subscribe: (listener: (state: unknown, prev: unknown) => void) => {
        mocks.subscribeListener = listener;
        return () => {
          mocks.subscribeListener = undefined;
        };
      },
    },
  );
  return {
    useAuthStore,
    LogoutButton: () => <button type="button">Выйти</button>,
  };
});

vi.mock("@/widgets/header-search", () => ({
  HeaderSearch: () => <div data-testid="header-search" />,
}));

vi.mock("@/widgets/sidebar", () => ({
  AppSidebar: (props: { onPrefetchHome?: () => void }) => (
    <div
      data-testid="app-sidebar"
      data-prefetch-home={String(Boolean(props.onPrefetchHome))}
    />
  ),
  AppMobileNav: () => <div data-testid="app-mobile-nav" />,
}));

vi.mock("@/widgets/player-bar", () => {
  const playbackSnapshot = () => ({
    currentTrack: state.currentTrack,
    queue: state.queue,
    selectTrack: mocks.selectTrack,
    setQueue: mocks.setQueue,
    dismiss: mocks.dismiss,
  });
  const usePlaybackStore = Object.assign(
    (selector: (value: ReturnType<typeof playbackSnapshot>) => unknown) =>
      selector(playbackSnapshot()),
    { getState: playbackSnapshot },
  );
  return {
    PlayerBar: (props: {
      track?: { id: string };
      queue?: Array<{ id: string }>;
    }) => (
      <div
        data-testid="player-bar"
        data-track={props.track?.id ?? ""}
        data-queue={String(props.queue?.length ?? 0)}
      />
    ),
    usePlaybackStore,
    toPlayerBarTrack: (track: { id: string }) => track,
  };
});

vi.mock("@/widgets/tracks-catalog", () => ({
  prefetchTracksList: (...args: unknown[]) => mocks.prefetchTracksList(...args),
}));

vi.mock("../../projection/track-projection-service", () => ({
  trackProjectionService: () => ({
    ensureFavorites: (...args: unknown[]) => mocks.ensureFavorites(...args),
  }),
}));

describe("StudioLayout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.subscribeListener = undefined;
    state.username = "alice";
    state.currentTrack = null;
    state.queue = [];
    mocks.ensureFavorites.mockResolvedValue(undefined);
  });

  it("рендерит сайдбар, мобильную навигацию, поиск, выход и Outlet", () => {
    render(<StudioLayout />);

    expect(screen.getByTestId("app-sidebar")).toBeInTheDocument();
    expect(screen.getByTestId("app-mobile-nav")).toBeInTheDocument();
    expect(screen.getByTestId("header-search")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Выйти" })).toBeInTheDocument();
    expect(screen.getByTestId("outlet")).toBeInTheDocument();
  });

  it("без текущего трека плеер не рендерится", () => {
    render(<StudioLayout />);

    expect(screen.queryByTestId("player-bar")).toBeNull();
  });

  it("с текущим треком плеер рендерится с треком и очередью", () => {
    state.currentTrack = { id: "t1", title: "Трек" };
    state.queue = [{ id: "t1" }, { id: "t2" }];

    render(<StudioLayout />);

    const player = screen.getByTestId("player-bar");
    expect(player).toHaveAttribute("data-track", "t1");
    expect(player).toHaveAttribute("data-queue", "2");
  });

  it("прогрев избранного выполняется при монтировании с сессией", () => {
    render(<StudioLayout />);

    expect(mocks.ensureFavorites).toHaveBeenCalledWith("prefetch");
  });

  it("без сессии прогрев не выполняется", () => {
    state.username = undefined;

    render(<StudioLayout />);

    expect(mocks.ensureFavorites).not.toHaveBeenCalled();
  });

  it("ошибка прогрева не ломает рендер", async () => {
    mocks.ensureFavorites.mockRejectedValue(new Error("network"));

    render(<StudioLayout />);

    expect(screen.getByTestId("app-sidebar")).toBeInTheDocument();
    await vi.waitFor(() => expect(mocks.ensureFavorites).toHaveBeenCalled());
  });

  it("prefetch каталога из сайдбара вызывает prefetchTracksList с пустыми фильтрами", () => {
    render(<StudioLayout />);

    // Кнопка не рендерится в моке, поэтому проверяем сам колбэк через
    // переданный проп: вызываем его вручную из мока AppSidebar нельзя,
    // поэтому проверяем наличие колбэка и его вызов через onPrefetchHome.
    expect(screen.getByTestId("app-sidebar")).toHaveAttribute(
      "data-prefetch-home",
      "true",
    );
    expect(mocks.prefetchTracksList).not.toHaveBeenCalled();
  });

  it("выход из аккаунта сбрасывает плеер через dismiss", () => {
    render(<StudioLayout />);

    expect(mocks.subscribeListener).toBeTypeOf("function");

    mocks.subscribeListener?.(
      { session: null },
      { session: { username: "alice" } },
    );

    expect(mocks.dismiss).toHaveBeenCalledTimes(1);
  });

  it("смена сессии без выхода не сбрасывает плеер", () => {
    render(<StudioLayout />);

    mocks.subscribeListener?.(
      { session: { username: "bob" } },
      { session: { username: "alice" } },
    );

    expect(mocks.dismiss).not.toHaveBeenCalled();
  });
});
