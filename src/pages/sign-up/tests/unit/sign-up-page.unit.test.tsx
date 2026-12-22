import type * as ReactRouter from "@tanstack/react-router";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SignUpPage } from "../../ui/SignUpPage";
import {
  checkEmail,
  isUserActive,
  register,
} from "@/features/auth/api/auth-api";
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

const mockedCheckEmail = vi.mocked(checkEmail);
const mockedIsUserActive = vi.mocked(isUserActive);
const mockedRegister = vi.mocked(register);

const FIELDS = [
  { placeholder: "Имя", value: "Иван" },
  { placeholder: "Фамилия", value: "Иванов" },
  { placeholder: "Логин", value: "new@music.store" },
  { placeholder: "Пароль", value: "secret" },
  { placeholder: "Повторите пароль", value: "secret" },
];

async function fillForm(
  user: ReturnType<typeof userEvent.setup>,
  overrides: Record<string, string> = {},
) {
  for (const field of FIELDS) {
    // findBy дожидается асинхронного монтирования маршрута роутером.
    await user.type(
      await screen.findByPlaceholderText(field.placeholder),
      overrides[field.placeholder] ?? field.value,
    );
  }
}

describe("SignUpPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("рисует все пять полей, кнопку регистрации и ссылку на вход", async () => {
    renderWithProviders(<SignUpPage />, { initialEntry: "/sign-up" });

    // Роутер монтирует маршрут асинхронно — ждём появления формы.
    for (const field of FIELDS) {
      expect(
        await screen.findByPlaceholderText(field.placeholder),
      ).toBeInTheDocument();
    }
    expect(
      screen.getByRole("button", { name: "Зарегистрироваться" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Войти" })).toBeInTheDocument();
  });

  it("кнопка заблокирована на пустой форме и запрос регистрации не уходит", async () => {
    const user = userEvent.setup({ delay: null });
    renderWithProviders(<SignUpPage />, { initialEntry: "/sign-up" });

    const submit = await screen.findByRole("button", {
      name: "Зарегистрироваться",
    });
    expect(submit).toBeDisabled();
    await user.click(submit);
    expect(mockedRegister).not.toHaveBeenCalled();
    expect(mockedCheckEmail).not.toHaveBeenCalled();
  });

  it("несовпадающие пароли показывают ошибку без обращения к сети", async () => {
    const user = userEvent.setup({ delay: null });
    renderWithProviders(<SignUpPage />, { initialEntry: "/sign-up" });

    // Ждём появления формы, так как роутер монтирует маршрут асинхронно.
    await screen.findByPlaceholderText("Имя");
    await fillForm(user, { "Повторите пароль": "другой-пароль" });
    await user.click(
      screen.getByRole("button", { name: "Зарегистрироваться" }),
    );

    expect(await screen.findByText("Пароли не совпадают")).toBeInTheDocument();
    expect(mockedRegister).not.toHaveBeenCalled();
    expect(mockedCheckEmail).not.toHaveBeenCalled();
  });

  it("успешная регистрация вызывает register с данными формы и ведёт на /verify-code", async () => {
    const user = userEvent.setup({ delay: null });
    mockedCheckEmail.mockResolvedValue(false);
    mockedRegister.mockResolvedValue({});
    renderWithProviders(<SignUpPage />, { initialEntry: "/sign-up" });

    await fillForm(user);
    await user.click(
      await screen.findByRole("button", { name: "Зарегистрироваться" }),
    );

    await waitFor(() => {
      expect(navigateSpy).toHaveBeenCalledWith({
        to: "/verify-code",
        search: { username: "new@music.store" },
      });
    });
    expect(mockedRegister).toHaveBeenCalledWith({
      firstName: "Иван",
      lastName: "Иванов",
      email: "new@music.store",
      password: "secret",
    });
    expect(mockedCheckEmail).toHaveBeenCalledWith("new@music.store");
  });

  it("занятый и активный email показывает ошибку и не регистрирует повторно", async () => {
    const user = userEvent.setup({ delay: null });
    mockedCheckEmail.mockResolvedValue(true);
    mockedIsUserActive.mockResolvedValue(true);
    renderWithProviders(<SignUpPage />, { initialEntry: "/sign-up" });

    await fillForm(user);
    await user.click(
      await screen.findByRole("button", { name: "Зарегистрироваться" }),
    );

    expect(await screen.findByText("Этот email уже занят")).toBeInTheDocument();
    expect(mockedRegister).not.toHaveBeenCalled();
    expect(navigateSpy).not.toHaveBeenCalled();
  });
});
