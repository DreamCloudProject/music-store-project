import type * as ReactRouter from "@tanstack/react-router";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HeaderSearch } from "../../ui/HeaderSearch";

const { mocks, state, pacer } = vi.hoisted(() => ({
  mocks: {
    navigate: vi.fn(),
  },
  state: {
    matches: {} as Record<string, unknown>,
    searches: {} as Record<string, Record<string, unknown>>,
  },
  pacer: {
    instances: [] as Array<{ cancel: () => void }>,
  },
}));

// Роутер замокан: ветки playlist/my-tracks недостижимы через тестовый роутер
// (в нём нет маршрута /playlist/$playlistId), а проверять их нужно.
vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof ReactRouter>();
  return {
    ...actual,
    useMatch: ({ from }: { from: string }) => state.matches[from] ?? false,
    useSearch: ({ from }: { from: string }) => state.searches[from] ?? {},
    useNavigate: () => mocks.navigate,
  };
});

// Debouncer выполняется немедленно, чтобы не ждать 400 мс в тестах.
vi.mock("@tanstack/pacer", () => ({
  Debouncer: class {
    private readonly fn: (value: string) => void;
    constructor(fn: (value: string) => void) {
      this.fn = fn;
      pacer.instances.push(this);
    }
    maybeExecute(value: string) {
      this.fn(value);
    }
    cancel() {}
  },
}));

const catalogSearch = {
  search: "",
  artists: [] as string[],
  genres: [] as string[],
  year: undefined as string | undefined,
};

function setupCatalog(search = "") {
  state.matches = { "/_studio/": true };
  state.searches = {
    "/_studio/": { ...catalogSearch, search },
  };
}

describe("HeaderSearch — ветки навигации", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    pacer.instances = [];
    setupCatalog();
  });

  it("дебаунс обновляет URL каталога с replace: true", async () => {
    const user = userEvent.setup({ delay: null });
    render(<HeaderSearch />);

    await user.type(
      screen.getByRole("searchbox", { name: "Поиск по трекам" }),
      "metal",
    );

    await waitFor(() => expect(mocks.navigate).toHaveBeenCalled());
    expect(mocks.navigate).toHaveBeenCalledWith({
      to: "/",
      search: { ...catalogSearch, search: "metal" },
      replace: true,
    });
  });

  it("отправка формы обновляет URL с replace: false", async () => {
    const user = userEvent.setup({ delay: null });
    render(<HeaderSearch />);

    await user.type(
      screen.getByRole("searchbox", { name: "Поиск по трекам" }),
      "  techno  ",
    );
    await user.click(screen.getByRole("button", { name: "Искать" }));

    await waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith({
        to: "/",
        search: { ...catalogSearch, search: "techno" },
        replace: false,
      }),
    );
  });

  it("очистка поля сбрасывает поиск в URL", async () => {
    const user = userEvent.setup({ delay: null });
    setupCatalog("metal");
    render(<HeaderSearch />);

    const searchbox = screen.getByRole("searchbox", {
      name: "Поиск по трекам",
    });
    await waitFor(() => expect(searchbox).toHaveValue("metal"));

    await user.clear(searchbox);

    await waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith({
        to: "/",
        search: { ...catalogSearch, search: "" },
        replace: true,
      }),
    );
  });

  it("пустое поле при пустом URL не вызывает навигацию", async () => {
    render(<HeaderSearch />);

    await waitFor(() => expect(mocks.navigate).not.toHaveBeenCalled());
  });

  it("в ветке my-tracks навигация идёт на /my-tracks", async () => {
    const user = userEvent.setup({ delay: null });
    state.matches = { "/_studio/my-tracks": true };
    state.searches = { "/_studio/my-tracks": { search: "" } };
    render(<HeaderSearch />);

    await user.type(
      screen.getByRole("searchbox", { name: "Поиск по трекам" }),
      "zhu",
    );

    await waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith({
        to: "/my-tracks",
        search: { search: "zhu" },
        replace: true,
      }),
    );
  });

  it("в ветке my-tracks очистка при пустом URL не шлёт пустую навигацию", async () => {
    const user = userEvent.setup({ delay: null });
    state.matches = { "/_studio/my-tracks": true };
    state.searches = { "/_studio/my-tracks": { search: "" } };
    render(<HeaderSearch />);

    const searchbox = screen.getByRole("searchbox", {
      name: "Поиск по трекам",
    });
    await user.type(searchbox, "zhu");
    await user.clear(searchbox);

    await waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith({
        to: "/my-tracks",
        search: { search: "zhu" },
        replace: true,
      }),
    );
    expect(
      mocks.navigate.mock.calls.filter(
        ([arg]) => (arg as { search: { search: string } }).search.search === "",
      ),
    ).toHaveLength(0);
  });

  it("в ветке playlist сохраняет id плейлиста и прежние фильтры", async () => {
    const user = userEvent.setup({ delay: null });
    state.matches = {
      "/_studio/playlist/$playlistId": { params: { playlistId: "pl-1" } },
    };
    state.searches = {
      "/_studio/playlist/$playlistId": {
        ...catalogSearch,
        search: "",
        artists: ["rock"],
      },
    };
    render(<HeaderSearch />);

    await user.type(
      screen.getByRole("searchbox", { name: "Поиск по трекам" }),
      "rock",
    );

    await waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith({
        to: "/playlist/$playlistId",
        params: { playlistId: "pl-1" },
        search: { ...catalogSearch, artists: ["rock"], search: "rock" },
        replace: true,
      }),
    );
  });

  it("в ветке playlist отправка формы сохраняет id плейлиста", async () => {
    const user = userEvent.setup({ delay: null });
    state.matches = {
      "/_studio/playlist/$playlistId": { params: { playlistId: "pl-2" } },
    };
    state.searches = {
      "/_studio/playlist/$playlistId": { ...catalogSearch, search: "" },
    };
    render(<HeaderSearch />);

    await user.type(
      screen.getByRole("searchbox", { name: "Поиск по трекам" }),
      "jazz",
    );
    await user.click(screen.getByRole("button", { name: "Искать" }));

    await waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith({
        to: "/playlist/$playlistId",
        params: { playlistId: "pl-2" },
        search: { ...catalogSearch, search: "jazz" },
        replace: false,
      }),
    );
  });

  it("в ветке playlist очистка поля сбрасывает поиск", async () => {
    const user = userEvent.setup({ delay: null });
    state.matches = {
      "/_studio/playlist/$playlistId": { params: { playlistId: "pl-3" } },
    };
    state.searches = {
      "/_studio/playlist/$playlistId": { ...catalogSearch, search: "rock" },
    };
    render(<HeaderSearch />);

    const searchbox = screen.getByRole("searchbox", {
      name: "Поиск по трекам",
    });
    await waitFor(() => expect(searchbox).toHaveValue("rock"));

    await user.clear(searchbox);

    await waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith({
        to: "/playlist/$playlistId",
        params: { playlistId: "pl-3" },
        search: { ...catalogSearch, search: "" },
        replace: true,
      }),
    );
  });

  it("размонтирование отменяет дебаунс", async () => {
    const { unmount } = render(<HeaderSearch />);

    expect(pacer.instances.length).toBeGreaterThan(0);
    const instance = pacer.instances.at(-1)!;
    const cancelSpy = vi.spyOn(instance, "cancel");

    unmount();

    expect(cancelSpy).toHaveBeenCalled();
  });
});
