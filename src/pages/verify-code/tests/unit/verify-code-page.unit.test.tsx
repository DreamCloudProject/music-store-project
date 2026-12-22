import type * as ReactRouter from "@tanstack/react-router";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { VerifyCodePage } from "../../ui/VerifyCodePage";
import {
  sendVerificationEmail,
  verifyEmail,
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

const mockedVerifyEmail = vi.mocked(verifyEmail);
const mockedSendVerificationEmail = vi.mocked(sendVerificationEmail);

const USERNAME = "user@music.store";

describe("VerifyCodePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("показывает email из search и держит подтверждение заблокированным до 6 цифр", async () => {
    renderWithProviders(<VerifyCodePage />, {
      initialEntry: `/verify-code?username=${USERNAME}`,
    });

    expect(
      await screen.findByText(new RegExp(`отправленного на ${USERNAME}`)),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Подтвердить" })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Отправить новый код" }),
    ).toBeInTheDocument();
  });

  it("ограничивает ввод кода шестью символами", async () => {
    const user = userEvent.setup({ delay: null });
    renderWithProviders(<VerifyCodePage />, {
      initialEntry: `/verify-code?username=${USERNAME}`,
    });

    const input = await screen.findByRole("textbox");
    await user.type(input, "1234567890");
    expect(input).toHaveValue("123456");

    const submit = screen.getByRole("button", { name: "Подтвердить" });
    expect(submit).toBeEnabled();
    expect(mockedVerifyEmail).not.toHaveBeenCalled();
  });

  it("успешное подтверждение вызывает verifyEmail и ведёт на /sign-in", async () => {
    const user = userEvent.setup({ delay: null });
    mockedVerifyEmail.mockResolvedValue(undefined);
    renderWithProviders(<VerifyCodePage />, {
      initialEntry: `/verify-code?username=${USERNAME}`,
    });

    await user.type(await screen.findByRole("textbox"), "123456");
    await user.click(screen.getByRole("button", { name: "Подтвердить" }));

    await waitFor(() => {
      expect(mockedVerifyEmail).toHaveBeenCalledWith({
        token: "123456",
        username: USERNAME,
      });
    });
    await waitFor(() => {
      expect(navigateSpy).toHaveBeenCalledWith({ to: "/sign-in" });
    });
  });

  it("неверный код показывает ошибку и автоматически высылает новый", async () => {
    const user = userEvent.setup({ delay: null });
    mockedVerifyEmail.mockRejectedValue(new Error("Неверный код"));
    mockedSendVerificationEmail.mockResolvedValue(undefined);
    renderWithProviders(<VerifyCodePage />, {
      initialEntry: `/verify-code?username=${USERNAME}`,
    });

    const input = await screen.findByRole("textbox");
    await user.type(input, "000000");
    await user.click(screen.getByRole("button", { name: "Подтвердить" }));

    expect(
      await screen.findByText("Код недействителен. Отправлен новый."),
    ).toBeInTheDocument();
    expect(mockedSendVerificationEmail).toHaveBeenCalledWith(USERNAME);
    // Поле кода очищено — подтверждение снова заблокировано.
    expect(input).toHaveValue("");
    expect(screen.getByRole("button", { name: "Подтвердить" })).toBeDisabled();
  });

  it("повторная отправка вызывает sendVerificationEmail и показывает сообщение", async () => {
    const user = userEvent.setup({ delay: null });
    mockedSendVerificationEmail.mockResolvedValue(undefined);
    renderWithProviders(<VerifyCodePage />, {
      initialEntry: `/verify-code?username=${USERNAME}`,
    });

    await user.click(
      await screen.findByRole("button", { name: "Отправить новый код" }),
    );

    expect(
      await screen.findByText("Новый код отправлен на почту"),
    ).toBeInTheDocument();
    expect(mockedSendVerificationEmail).toHaveBeenCalledWith(USERNAME);
    expect(mockedVerifyEmail).not.toHaveBeenCalled();
  });
});
