import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { usePlaylistsQuery } from "../../api/playlists.query";
import type { Playlist } from "../../api/playlists.types";
import { PlaylistsPanel } from "../../ui/PlaylistsPanel";

vi.hoisted(() => vi.resetModules());

vi.mock("../../api/playlists.query", () => ({
  usePlaylistsQuery: vi.fn(),
}));

const mockedUsePlaylistsQuery = vi.mocked(usePlaylistsQuery);

const playlists: Playlist[] = [
  { id: "pl-1", title: "Русский рок", skuIds: [] },
  { id: "pl-2", title: "Зарубежные хиты", skuIds: [] },
];

function queryState(overrides: Record<string, unknown> = {}) {
  return {
    data: playlists,
    error: null,
    fetchNextPage: vi.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
    isPending: false,
    isPlaceholderData: false,
    isError: false,
    refetch: vi.fn(() => Promise.resolve()),
    ...overrides,
  } as unknown as ReturnType<typeof usePlaylistsQuery>;
}

async function renderPanel({
  layout = "desktop",
  initialEntry = "/",
}: {
  layout?: "desktop" | "mobile";
  initialEntry?: string;
} = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const rootRoute = createRootRoute({
    component: () => <Outlet />,
  });
  const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    validateSearch: (raw) =>
      z.object({ search: z.string().optional().default("") }).parse(raw),
    component: () => <PlaylistsPanel layout={layout} />,
  });
  const playlistRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/playlist/$playlistId",
    component: () => null,
  });
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [initialEntry] }),
    routeTree: rootRoute.addChildren([indexRoute, playlistRoute]),
  });
  await router.load();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      {children}
    </QueryClientProvider>
  );
  const view = render(<div />, { wrapper });
  await screen.findByRole("navigation", { name: "Плейлисты" });
  return { ...view, queryClient };
}

describe("PlaylistsPanel", () => {
  beforeEach(() => {
    mockedUsePlaylistsQuery.mockReset();
  });

  it("desktop: показывает скелетоны и блокирует кнопку при загрузке", async () => {
    mockedUsePlaylistsQuery.mockReturnValue(
      queryState({ data: [], isPending: true }),
    );
    const { container } = await renderPanel();

    const nav = screen.getByRole("navigation", { name: "Плейлисты" });
    expect(nav).toHaveAttribute("aria-busy", "true");
    expect(container.querySelectorAll("li")).toHaveLength(5);
    expect(
      screen.getByRole("button", { name: "Обновить плейлисты" }),
    ).toBeDisabled();
  });

  it("desktop: показывает скелетоны при ошибке загрузки", async () => {
    mockedUsePlaylistsQuery.mockReturnValue(
      queryState({ data: [], isError: true, error: new Error("boom") }),
    );
    const { container } = await renderPanel();

    expect(container.querySelectorAll("li")).toHaveLength(5);
    expect(
      screen.getByRole("button", { name: "Обновить плейлисты" }),
    ).toBeEnabled();
  });

  it("desktop: рендерит карточки плейлистов со ссылками", async () => {
    mockedUsePlaylistsQuery.mockReturnValue(queryState());
    await renderPanel();

    const nav = screen.getByRole("navigation", { name: "Плейлисты" });
    expect(nav).toHaveAttribute("aria-busy", "false");
    const first = screen.getByRole("link", { name: "Русский рок" });
    expect(first).toHaveAttribute(
      "href",
      expect.stringContaining("/playlist/pl-1"),
    );
    expect(
      screen.getByRole("link", { name: "Зарубежные хиты" }),
    ).toHaveAttribute("href", expect.stringContaining("/playlist/pl-2"));
  });

  it("desktop: подставляет поисковый запрос в ссылку плейлиста", async () => {
    mockedUsePlaylistsQuery.mockReturnValue(queryState());
    await renderPanel({ initialEntry: "/?search=рок" });

    expect(screen.getByRole("link", { name: "Русский рок" })).toHaveAttribute(
      "href",
      expect.stringContaining("search="),
    );
  });

  it("desktop: помечает карточки при обновлении из кеша (placeholder)", async () => {
    mockedUsePlaylistsQuery.mockReturnValue(
      queryState({ isPlaceholderData: true }),
    );
    await renderPanel();

    const nav = screen.getByRole("navigation", { name: "Плейлисты" });
    expect(nav).toHaveAttribute("aria-busy", "true");
    const link = screen.getByRole("link", { name: /Русский рок/ });
    expect(link).toHaveAttribute(
      "title",
      "Русский рок (данные из кеша, список загружается)",
    );
    expect(link).toHaveAttribute("data-placeholder", "true");
  });

  it("desktop: запрашивает следующую страницу у конца списка", async () => {
    const fetchNextPage = vi.fn();
    mockedUsePlaylistsQuery.mockReturnValue(
      queryState({ hasNextPage: true, fetchNextPage }),
    );
    await renderPanel();

    await waitFor(() => expect(fetchNextPage).toHaveBeenCalled());
  });

  it("desktop: обновление обрезает кеш до первой страницы и перезапрашивает", async () => {
    const refetch = vi.fn(() => Promise.resolve());
    mockedUsePlaylistsQuery.mockReturnValue(queryState({ refetch }));
    const { queryClient } = await renderPanel();
    queryClient.setQueryData(["playlists", "list"], {
      pages: [
        { items: playlists, nextOffset: 5 },
        {
          items: [{ id: "pl-3", title: "Ещё плейлист", skuIds: [] }],
          nextOffset: null,
        },
      ],
      pageParams: [0, 5],
    });

    const user = userEvent.setup();
    await user.click(
      screen.getByRole("button", { name: "Обновить плейлисты" }),
    );

    expect(refetch).toHaveBeenCalled();
    await waitFor(() => {
      const cached = queryClient.getQueryData<{ pages: unknown[] }>([
        "playlists",
        "list",
      ]);
      expect(cached?.pages).toHaveLength(1);
    });
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Обновить плейлисты" }),
      ).toBeEnabled();
    });
  });

  it("mobile: показывает карусельные скелетоны при загрузке", async () => {
    mockedUsePlaylistsQuery.mockReturnValue(
      queryState({ data: [], isPending: true }),
    );
    const { container } = await renderPanel({ layout: "mobile" });

    const nav = screen.getByRole("navigation", { name: "Плейлисты" });
    expect(nav).toHaveAttribute("aria-busy", "true");
    expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(
      5,
    );
    expect(
      screen.getByRole("button", { name: "Обновить плейлисты" }),
    ).toBeDisabled();
  });

  it("mobile: рендерит панель с кнопкой обновления после загрузки", async () => {
    mockedUsePlaylistsQuery.mockReturnValue(queryState());
    await renderPanel({ layout: "mobile" });

    expect(
      screen.getByRole("navigation", { name: "Плейлисты" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Обновить плейлисты" }),
    ).toBeEnabled();
  });
});
