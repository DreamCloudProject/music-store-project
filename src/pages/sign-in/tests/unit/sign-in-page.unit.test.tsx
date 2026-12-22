import type * as ReactRouter from "@tanstack/react-router";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SignInPage } from "../../ui/SignInPage";
import { useAuthStore } from "@/features/auth";
import { checkEmail, isUserActive, login } from "@/features/auth/api/auth-api";
import { renderWithProviders } from "@/shared/tests";

// Сбрасываем реестр модулей, чтобы vi.mock гарантированно перехватил
// закешированные импорты слайса auth (см. track-filters-api.unit.test.tsx).
vi.hoisted(() => vi.resetModules());

const { navigateSpy } = vi.hoisted(() => ({ navigateSpy: vi.fn() }));

// Подменяем только useRouter: навигация фиксируется шпионом, а useSearch
// остаётся настоящим и работает внутри RouterProvider из renderWithProviders.
vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof ReactRouter>();
  return { ...actual, useRouter: () => ({ navigate: navigateSpy }) };
});

// Сетевой слой auth замокан на уровне модуля: реальные fetch-запросы не уходят.
vi.mock("@/features/auth/api/auth-api", () => ({
  checkEmail: vi.fn(),
  register: vi.fn(),
  validateVerificationToken: vi.fn(),
  sendVerificationEmail: vi.fn(),
  isUserActive: vi.fn(),
  login: vi.fn(),
  validateToken: vi.fn(),
  verifyEmail: vi.fn(),
  logout: vi.fn(),
}));

const mockedLogin = vi.mocked(login);
const mockedCheckEmail = vi.mocked(checkEmail);
const mockedIsUserActive = vi.mocked(isUserActive);

describe("SignInPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.getState().clearSession();
  });

  it("рисует шапку AuthLayout, поля логина/пароля и обе кнопки", async () => {
    renderWithProviders(<SignInPage />, { initialEntry: "/sign-in" });

    // Роутер монтирует маршрут асинхронно — ждём появления формы.
    expect(await screen.findByAltText("MusicLab")).toBeInTheDocument();
    expect(await screen.findByPlaceholderText("Логин")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Пароль")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Войти" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Зарегистрироваться" }),
    ).toBeInTheDocument();
  });

  it("кнопка входа заблокирована на пустой форме и запрос не уходит", async () => {
    const user = userEvent.setup({ delay: null });
    renderWithProviders(<SignInPage />, { initialEntry: "/sign-in" });

    const submit = await screen.findByRole("button", { name: "Войти" });
    expect(submit).toBeDisabled();
    await user.click(submit);
    expect(mockedLogin).not.toHaveBeenCalled();

    // Заполнен только логин — форма по-прежнему заблокирована.
    await user.type(screen.getByPlaceholderText("Логин"), "user@music.store");
    expect(submit).toBeDisabled();
    expect(mockedLogin).not.toHaveBeenCalled();
  });

  it("успешный вход вызывает login с введёнными данными и сохраняет сессию", async () => {
    const user = userEvent.setup({ delay: null });
    mockedLogin.mockResolvedValue({ token: "tok-1" });
    renderWithProviders(<SignInPage />, { initialEntry: "/sign-in" });

    await user.type(
      await screen.findByPlaceholderText("Логин"),
      "user@music.store",
    );
    await user.type(screen.getByPlaceholderText("Пароль"), "secret");
    await user.click(screen.getByRole("button", { name: "Войти" }));

    await waitFor(() => {
      expect(useAuthStore.getState().session).toEqual({
        token: "tok-1",
        username: "user@music.store",
      });
    });
    expect(mockedLogin).toHaveBeenCalledWith({
      username: "user@music.store",
      password: "secret",
    });
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it("неверные креды показывают сообщение об ошибке и не сохраняют сессию", async () => {
    const user = userEvent.setup({ delay: null });
    mockedLogin.mockRejectedValue(new Error("Неверный логин или пароль"));
    mockedCheckEmail.mockResolvedValue(false);
    renderWithProviders(<SignInPage />, { initialEntry: "/sign-in" });

    await user.type(
      await screen.findByPlaceholderText("Логин"),
      "user@music.store",
    );
    await user.type(screen.getByPlaceholderText("Пароль"), "wrong");
    await user.click(screen.getByRole("button", { name: "Войти" }));

    expect(
      await screen.findByText("Неверный email или пароль"),
    ).toBeInTheDocument();
    expect(useAuthStore.getState().session).toBeNull();
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it("неактивный аккаунт перенаправляет на /verify-code", async () => {
    const user = userEvent.setup({ delay: null });
    mockedLogin.mockRejectedValue(new Error("Неверный логин или пароль"));
    mockedCheckEmail.mockResolvedValue(true);
    mockedIsUserActive.mockResolvedValue(false);
    renderWithProviders(<SignInPage />, { initialEntry: "/sign-in" });

    await user.type(
      await screen.findByPlaceholderText("Логин"),
      "user@music.store",
    );
    await user.type(screen.getByPlaceholderText("Пароль"), "secret");
    await user.click(screen.getByRole("button", { name: "Войти" }));

    await waitFor(() => {
      expect(navigateSpy).toHaveBeenCalledWith({
        to: "/verify-code",
        search: { username: "user@music.store" },
      });
    });
  });
});
