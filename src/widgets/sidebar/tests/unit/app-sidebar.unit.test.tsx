import type * as ReactRouter from "@tanstack/react-router";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppMobileNav, AppSidebar } from "../../ui/AppSidebar";

const { mocks, theme } = vi.hoisted(() => ({
  mocks: {
    toggleTheme: vi.fn(),
    getResolvedIsDark: vi.fn(),
  },
  theme: {
    resolvedIsDark: false as boolean,
  },
}));

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof ReactRouter>();
  return {
    ...actual,
    Link: ({
      children,
      ...rest
    }: {
      to: string;
      children?: React.ReactNode;
    } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
      <a href={rest.to ?? "/"} {...rest}>
        {children}
      </a>
    ),
  };
});

vi.mock("@/shared/lib", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    toggleTheme: mocks.toggleTheme,
    getResolvedIsDark: () => theme.resolvedIsDark,
  };
});

describe("AppSidebar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    theme.resolvedIsDark = false;
  });

  it("рендерит логотип, бургер и навигацию со ссылками", () => {
    render(<AppSidebar />);

    expect(
      screen.getByRole("link", { name: "На главную" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Меню" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Меню" }));

    const nav = screen.getByRole("navigation", { name: "Основная навигация" });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Мои треки" })).toBeInTheDocument();
  });

  it("меню по умолчанию свернуто и раскрывается по бургеру", () => {
    render(<AppSidebar />);

    const burger = screen.getByRole("button", { name: "Меню" });
    expect(burger).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(burger);

    expect(screen.getByRole("button", { name: "Меню" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByText("Главное")).toBeVisible();
    expect(screen.getByText("Query cache")).toBeVisible();
  });

  it("prefetch-колбэки прокидываются в навигацию", () => {
    const onPrefetchHome = vi.fn();
    const onPrefetchMyTracks = vi.fn();

    render(
      <AppSidebar
        onPrefetchHome={onPrefetchHome}
        onPrefetchMyTracks={onPrefetchMyTracks}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Меню" }));

    fireEvent.mouseEnter(screen.getByRole("link", { name: "Главное" }));
    expect(onPrefetchHome).toHaveBeenCalledTimes(1);

    fireEvent.mouseEnter(screen.getByRole("link", { name: "Мои треки" }));
    expect(onPrefetchMyTracks).toHaveBeenCalledTimes(1);

    // Кнопка выхода есть в десктопном меню (onNavigate там не принимается).
    expect(screen.getByRole("button", { name: "Выйти" })).toBeInTheDocument();
  });

  it("переключатель темы отражает текущую тему и реагирует на клик", () => {
    theme.resolvedIsDark = true;

    render(<AppSidebar />);

    fireEvent.click(screen.getByRole("button", { name: "Меню" }));

    const toggle = screen.getByRole("button", {
      name: "Переключить на светлую тему",
    });
    expect(toggle).toBeInTheDocument();

    mocks.toggleTheme.mockReturnValue("light");
    fireEvent.click(toggle);

    expect(mocks.toggleTheme).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole("button", { name: "Переключить на тёмную тему" }),
    ).toBeInTheDocument();
  });
});

describe("AppMobileNav", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    theme.resolvedIsDark = false;
  });

  it("открывает мобильное меню в Sheet и закрывает по навигации", () => {
    const onPrefetchHome = vi.fn();
    render(<AppMobileNav onPrefetchHome={onPrefetchHome} />);

    // Логотип виден сразу, меню скрыто за бургером.
    expect(
      screen.getByRole("link", { name: "На главную" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Мои треки")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Меню" }));

    expect(screen.getByText("Мои треки")).toBeVisible();

    const homeLink = screen.getAllByRole("link", { name: "Главное" }).at(-1)!;
    fireEvent.mouseEnter(homeLink);
    expect(onPrefetchHome).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Выйти" }));

    expect(screen.queryByText("Мои треки")).not.toBeInTheDocument();
  });

  it("Sheet закрывается по кнопке «Закрыть меню»", () => {
    render(<AppMobileNav />);

    fireEvent.click(screen.getByRole("button", { name: "Меню" }));
    expect(screen.getByText("Мои треки")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Закрыть меню" }));

    expect(screen.queryByText("Мои треки")).not.toBeInTheDocument();
  });
});
