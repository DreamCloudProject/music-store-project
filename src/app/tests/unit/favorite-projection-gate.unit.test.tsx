import type * as ReactQuery from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { FavoriteProjectionGate } from "../../projection/FavoriteProjectionGate";

const { mocks, state } = vi.hoisted(() => ({
  mocks: {
    useQuery: vi.fn(),
    useQueryClient: vi.fn(),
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

vi.mock("@/features/auth", () => ({
  useAuthStore: (selector: (value: { session: unknown }) => unknown) =>
    selector({ session: state.session }),
}));

vi.mock("@/pages/my-tracks", () => ({
  MyTracksPage: () => <div data-testid="my-tracks-page">Мои треки</div>,
}));

vi.mock("../../projection/track-projection-service", () => ({
  trackProjectionService: () => ({
    getTelemetry: () => ({ generation: 1 }),
    ensureFavorites: vi.fn(() => Promise.resolve({ status: "ready" })),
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

describe("FavoriteProjectionGate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.session = { username: "user@music.store" };
    mocks.useQueryClient.mockReturnValue({ invalidateQueries: vi.fn() });
  });

  it("при статусе ready рендерит страницу избранного", () => {
    mockQuery({ data: { status: "ready" } });

    render(<FavoriteProjectionGate />);

    expect(screen.getByTestId("my-tracks-page")).toBeInTheDocument();
  });

  it("показывает состояние загрузки, пока проекция не готова", () => {
    mockQuery({ isFetching: true });

    render(<FavoriteProjectionGate />);

    expect(
      screen.getByText("Подготавливаем избранные треки"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("при статусе blocked сообщает об ошибке и предлагает повтор", () => {
    mockQuery({ data: { status: "blocked" } });

    render(<FavoriteProjectionGate />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Не удалось загрузить избранное",
    );
    expect(
      screen.getByRole("button", { name: "Повторить загрузку" }),
    ).toBeInTheDocument();
  });

  it("при статусе partial предупреждает о неполноте и предлагает повтор", () => {
    mockQuery({ data: { status: "partial" } });

    render(<FavoriteProjectionGate />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Не все избранные треки получены. Полнота пока не подтверждена.",
    );
    expect(
      screen.getByRole("button", { name: "Повторить загрузку" }),
    ).toBeInTheDocument();
  });

  it("при isError показывает сообщение об ошибке", () => {
    mockQuery({ isError: true });

    render(<FavoriteProjectionGate />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Не удалось загрузить избранное",
    );
  });

  it("повторная загрузка вызывает refetch", () => {
    mockQuery({ data: { status: "blocked" } });

    render(<FavoriteProjectionGate />);

    screen.getByRole("button", { name: "Повторить загрузку" }).click();

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("кнопка повтора заблокирована во время загрузки", () => {
    mockQuery({ data: { status: "blocked" }, isFetching: true });

    render(<FavoriteProjectionGate />);

    expect(
      screen.getByRole("button", { name: "Повторить загрузку" }),
    ).toBeDisabled();
  });

  it("без сессии запрос проекции отключён", () => {
    state.session = null;
    mockQuery({});

    render(<FavoriteProjectionGate />);

    const options = mocks.useQuery.mock.calls[0][0] as {
      enabled: boolean;
      queryKey: unknown[];
    };
    expect(options.enabled).toBe(false);
    expect(options.queryKey).toContain("favorites");
  });
});
