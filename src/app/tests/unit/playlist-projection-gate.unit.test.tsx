import type * as ReactQuery from "@tanstack/react-query";
import type * as ReactRouter from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PlaylistProjectionGate } from "../../projection/PlaylistProjectionGate";

const { mocks, state } = vi.hoisted(() => ({
  mocks: {
    useQuery: vi.fn(),
    useQueryClient: vi.fn(),
    useParams: vi.fn(),
    useSearch: vi.fn(),
  },
  state: {
    session: { username: "user@music.store" } as { username: string } | null,
  },
}));

vi.mock("@tanstack/react-query", async (importOriginal) => {
  const actual = await importOriginal<typeof ReactQuery>();
  return {
    ...actual,
    useQuery: mocks.useQuery,
    useQueryClient: mocks.useQueryClient,
  };
});

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof ReactRouter>();
  return {
    ...actual,
    useParams: mocks.useParams,
    useSearch: mocks.useSearch,
  };
});

vi.mock("@/features/auth", () => ({
  useAuthStore: (selector: (value: { session: unknown }) => unknown) =>
    selector({ session: state.session }),
}));

vi.mock("@/pages/tracks", () => ({
  TracksPage: () => <div data-testid="tracks-page">Треки</div>,
}));

vi.mock("../../projection/track-projection-service", () => ({
  trackProjectionService: () => ({
    getTelemetry: () => ({ generation: 1 }),
    ensurePlaylist: vi.fn(() => Promise.resolve({ status: "ready" })),
  }),
}));

const refetch = vi.fn();

function mockQuery(result: {
  data?: { status: string };
  isError?: boolean;
  isFetching?: boolean;
}) {
  mocks.useQuery.mockReturnValue({
    data: result.data,
    isError: result.isError ?? false,
    isFetching: result.isFetching ?? false,
    refetch,
  });
}

describe("PlaylistProjectionGate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.session = { username: "user@music.store" };
    mocks.useQueryClient.mockReturnValue({ invalidateQueries: vi.fn() });
    mocks.useParams.mockReturnValue({ playlistId: "pl-1" });
    mocks.useSearch.mockReturnValue({ search: "" });
  });

  it("при статусе ready рендерит страницу треков", () => {
    mockQuery({ data: { status: "ready" } });

    render(<PlaylistProjectionGate />);

    expect(screen.getByTestId("tracks-page")).toBeInTheDocument();
  });

  it("показывает состояние загрузки первой страницы плейлиста", () => {
    mockQuery({ isFetching: true });

    render(<PlaylistProjectionGate />);

    expect(
      screen.getByText("Подготавливаем первую страницу плейлиста"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("при статусе blocked сообщает об ошибке и предлагает повтор", () => {
    mockQuery({ data: { status: "blocked" } });

    render(<PlaylistProjectionGate />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Не удалось подготовить плейлист",
    );
    expect(
      screen.getByRole("button", { name: "Повторить загрузку" }),
    ).toBeInTheDocument();
  });

  it("при статусе partial предлагает повторить загрузку", () => {
    mockQuery({ data: { status: "partial" } });

    render(<PlaylistProjectionGate />);

    expect(
      screen.getByRole("button", { name: "Повторить загрузку" }),
    ).toBeInTheDocument();
  });

  it("при isError показывает сообщение об ошибке", () => {
    mockQuery({ isError: true });

    render(<PlaylistProjectionGate />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Не удалось подготовить плейлист",
    );
  });

  it("повторная загрузка вызывает refetch", () => {
    mockQuery({ data: { status: "blocked" } });

    render(<PlaylistProjectionGate />);

    screen.getByRole("button", { name: "Повторить загрузку" }).click();

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("кнопка повтора заблокирована во время загрузки", () => {
    mockQuery({ data: { status: "partial" }, isFetching: true });

    render(<PlaylistProjectionGate />);

    expect(
      screen.getByRole("button", { name: "Повторить загрузку" }),
    ).toBeDisabled();
  });

  it("в ключ запроса попадают id плейлиста и поисковый запрос", () => {
    mocks.useSearch.mockReturnValue({ search: "рок" });
    mockQuery({});

    render(<PlaylistProjectionGate />);

    const options = mocks.useQuery.mock.calls[0][0] as {
      enabled: boolean;
      queryKey: unknown[];
    };
    expect(options.queryKey).toContain("pl-1");
    expect(options.queryKey).toContain("рок");
    expect(options.enabled).toBe(true);
  });

  it("без сессии запрос проекции отключён", () => {
    state.session = null;
    mockQuery({});

    render(<PlaylistProjectionGate />);

    const options = mocks.useQuery.mock.calls[0][0] as { enabled: boolean };
    expect(options.enabled).toBe(false);
  });
});
