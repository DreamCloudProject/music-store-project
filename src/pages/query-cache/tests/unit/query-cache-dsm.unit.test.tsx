import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { QueryCacheDsm } from "../../ui/QueryCacheDsm";

HTMLElement.prototype.scrollTo = vi.fn();

// DSM-матрица тяжело рендерится в jsdom: под coverage и нагрузкой CPU
// интерактивные тесты ниже выходят за общий testTimeout проекта (15 с).
vi.setConfig({ testTimeout: 30000 });

function dossier() {
  const mark = screen.getByText("досье · операция");
  return mark.closest("div")!;
}

function rail() {
  const svg = document.querySelector('svg[aria-label="рельса config"]');
  expect(svg).not.toBeNull();
  return svg!;
}

describe("QueryCacheDsm", () => {
  it("до выбора показывает подсказку и рельсу config", () => {
    const { container } = render(<QueryCacheDsm />);
    expect(
      screen.getByText(
        "кликните место или ребро — config только переключает рельсу",
      ),
    ).toBeInTheDocument();
    expect(
      container.querySelector('svg[aria-label="рельса config"]'),
    ).not.toBeNull();
    for (const config of ["1. Главная", "8. Сайдбар XOR"]) {
      expect(screen.getByRole("button", { name: config })).toBeInTheDocument();
    }
  });

  it("клик по месту открывает досье места", async () => {
    const user = userEvent.setup();
    render(<QueryCacheDsm />);
    await user.click(screen.getAllByRole("button", { name: "TrackById" })[0]!);
    const body = dossier().textContent ?? "";
    expect(body).toContain("TrackById · TrackById");
    expect(body).toContain("треки");
    expect(body).toContain("карточка. persist — тень страниц списка");
    expect(body).toContain("исходящие:");
    expect(body).toContain("входящие:");
  });

  it("клик по ребру открывает досье ребра с операцией", async () => {
    const { container } = render(<QueryCacheDsm />);
    const edgeButton = container.querySelector(
      'button[title^="e-list-upsert"]',
    );
    expect(edgeButton).not.toBeNull();
    fireEvent.click(edgeButton!);
    const body = dossier().textContent ?? "";
    expect(body).toContain("e-list-upsert");
    expect(body).toContain("TrackList → TrackById");
    expect(body).toContain("страница пишет единицы");
    expect(
      screen.getByText(
        "upsert · страница → тело единицы · 1:1 по id · overwrite persist",
      ),
    ).toBeInTheDocument();
  });

  it("клик по пустой клетке показывает обратную подсветку", async () => {
    render(<QueryCacheDsm />);
    fireEvent.click(
      screen.getByRole("button", { name: "TrackById → TrackList пусто" }),
    );
    expect(
      screen.getByText("пустая клетка · обратная подсвечена"),
    ).toBeInTheDocument();
  });

  it("клик по мешку на рельсе открывает досье мешка", async () => {
    render(<QueryCacheDsm />);
    const svg = rail();
    const union = Array.from(svg.querySelectorAll("text")).find(
      (text) => text.textContent === "∪",
    );
    expect(union).toBeDefined();
    fireEvent.click(union!.closest("g")!);
    const body = dossier().textContent ?? "";
    expect(body).toContain("bag-ingest · мешок antichain");
    expect(body).toContain("члены: TrackBySku ∥ TrackByArtist ∥ TrackByGenre");
    expect(body).toContain("порядок записи не важен");
  });

  it("клик по месту на рельсе тоже открывает досье места", () => {
    render(<QueryCacheDsm />);
    const svg = rail();
    const placeText = Array.from(svg.querySelectorAll("text")).find(
      (text) => text.textContent === "TrackById",
    );
    expect(placeText).toBeDefined();
    fireEvent.click(placeText!.closest("g")!);
    expect(dossier().textContent).toContain(
      "карточка. persist — тень страниц списка",
    );
  });

  it("переключение рельсы на XOR и обратно", async () => {
    const user = userEvent.setup();
    render(<QueryCacheDsm />);
    await user.click(screen.getByRole("button", { name: "8. Сайдбар XOR" }));
    const svg = rail();
    const labels = Array.from(svg.querySelectorAll("text")).map(
      (text) => text.textContent,
    );
    expect(labels).toContain("XOR");
    expect(labels).toContain("PREFETCH");
    expect(screen.getByText(/Choice, не мешок/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "1. Главная" }));
    expect(
      screen.getByText(/канон → upsert → мешок ingest/),
    ).toBeInTheDocument();
  });

  it("исключения мешков перечислены", () => {
    render(<QueryCacheDsm />);
    expect(
      screen.getByText(
        /мешок = антицепь: на рельсе ∪\/∩ на вилке \(out\) или сходе \(in\)/,
      ),
    ).toBeInTheDocument();
  });
});
