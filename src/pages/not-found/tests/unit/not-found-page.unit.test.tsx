import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "@/shared/tests";

import { NotFoundPage } from "../../index";

describe("NotFoundPage", () => {
  it("рендерит код 404 и поясняющий контент", async () => {
    renderWithProviders(<NotFoundPage />);

    expect(
      await screen.findByRole("heading", { name: "404" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Страница не найдена")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Возможно, она была удалена или перенесена на другой адрес",
      ),
    ).toBeInTheDocument();
  });

  it("показывает ссылку возврата на главную", async () => {
    renderWithProviders(<NotFoundPage />);

    const link = await screen.findByRole("link", {
      name: "Вернуться на главную",
    });

    expect(link.getAttribute("href")).toMatch(/^\/(?:\?|$)/);
  });

  it("держит весь контент внутри основного лендмарка", async () => {
    renderWithProviders(<NotFoundPage />);

    const main = await screen.findByRole("main");

    expect(
      within(main).getByRole("heading", { name: "404" }),
    ).toBeInTheDocument();
    expect(
      within(main).getByRole("link", { name: "Вернуться на главную" }),
    ).toBeInTheDocument();
  });
});
