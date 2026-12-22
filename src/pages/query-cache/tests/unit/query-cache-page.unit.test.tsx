import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { QueryCacheGraph } from "../../ui/QueryCacheGraph";
import { QueryCachePage } from "../../index";
import type { CacheCellId } from "../../ui/cache-graph-model";

HTMLElement.prototype.scrollTo = vi.fn();

vi.mock("elkjs", async () => {
  const { mockElkjsFactory } = await import("./mock-elkjs");
  return mockElkjsFactory();
});

function atlasSection() {
  return screen.getByText("Ячейки кеша").closest("section")!;
}

function chip(title: string) {
  const button = atlasSection().querySelector(`button[title="${title}"]`);
  expect(button, `нет чипа ${title}`).not.toBeNull();
  return button!;
}

describe("QueryCachePage", () => {
  it("рисует шапку, gauge-шкалы и сводку сценариев", () => {
    render(<QueryCachePage />);
    expect(
      screen.getByRole("heading", { name: "Query Observer" }),
    ).toBeInTheDocument();
    expect(screen.getByText("persist buster public-v5")).toBeInTheDocument();
    expect(
      screen.getByLabelText(/Полнота проекции: \d+ из 100/),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Coverage: \d+ из 100/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Labeled: \d+ из 100/)).toBeInTheDocument();
    expect(screen.getByLabelText(/1 − leak: \d+ из 100/)).toBeInTheDocument();
    expect(screen.getByText("legal 9/9")).toBeInTheDocument();
    expect(screen.getByText("legal 9/9").parentElement?.textContent).toContain(
      "holes 11",
    );
    expect(screen.getByText("legal 9/9").parentElement?.textContent).toContain(
      "obligation 22",
    );
  });

  it("таблица сценариев содержит все строки и скор", () => {
    render(<QueryCachePage />);
    expect(screen.getByText("Каталог → tracks byId")).toBeInTheDocument();
    expect(
      screen.getByText("Плейлист с главной → таблица"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Deep-link плейлиста → таблица"),
    ).toBeInTheDocument();
    expect(screen.getByText("Строка таблицы → плеер")).toBeInTheDocument();
    expect(screen.getAllByText("100").length).toBeGreaterThan(0);
    expect(screen.getAllByText("0").length).toBeGreaterThan(0);
  });

  it("разделы страницы на месте", () => {
    render(<QueryCachePage />);
    for (const title of [
      "Сценарии",
      "Ячейки кеша",
      "Манифест надстройки",
      "История: DSM и config",
      "Цепь: время · выдача · ключ",
      "Навигационный prefetch",
      "Шкалы рядом с coverage",
      "Observer",
      "Где поднять coverage без leak",
      "Scan tax — не coverage",
      "Сценарии UI → pomset",
    ]) {
      expect(screen.getByText(title)).toBeInTheDocument();
    }
    expect(screen.getAllByText("антицепь ∩").length).toBeGreaterThan(0);
    expect(screen.getByLabelText(/Полнота проекции:/)).toBeInTheDocument();
  });

  it("таблица Observer заполнена политиками ключей", () => {
    render(<QueryCachePage />);
    for (const key of [
      '["tracks","list",params]',
      '["tracks","potential"]',
      '["playlists","list"]',
      '["tracks","favorites",username]',
      "PlayerQueue Zustand",
    ]) {
      expect(screen.getAllByText(key).length).toBeGreaterThan(0);
    }
    for (const status of ["fresh", "stale", "inactive"]) {
      expect(screen.getAllByTitle(status).length).toBeGreaterThan(0);
    }
  });

  it("манифест и DSM отрисовываются со своими таблицами", () => {
    render(<QueryCachePage />);
    expect(
      screen.getAllByText("полуканон своего ключа").length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText("ответ GET").length).toBeGreaterThan(0);
    expect(
      screen.getByText(
        /кликните место или ребро — config только переключает рельсу/,
      ),
    ).toBeInTheDocument();
    expect(screen.getAllByText("TrackById").length).toBeGreaterThan(0);
  });

  it("атлас: по умолчанию выбран TrackList с params и observer TracksPage", () => {
    render(<QueryCachePage />);
    const atlas = within(atlasSection());
    expect(atlas.getByText("полустандарт · Трек")).toBeInTheDocument();
    expect(
      atlas.getAllByText('["tracks","list",params]').length,
    ).toBeGreaterThan(0);
    expect(
      atlas.getByText("params ключа · чужая сущность"),
    ).toBeInTheDocument();
    expect(atlas.getByText("TracksPage")).toBeInTheDocument();
    expect(
      atlas.getByText(
        "выберите чтение или запись на атласе или на схеме — здесь откроются таблицы информера.",
      ),
    ).toBeInTheDocument();
  });

  it("выбор ячейки TrackById меняет ключ и показывает отсутствие observer", async () => {
    const user = userEvent.setup();
    render(<QueryCachePage />);
    await user.click(chip("TrackById · единица"));
    const atlas = within(atlasSection());
    expect(atlas.getAllByText('["tracks","byId",id]').length).toBeGreaterThan(
      0,
    );
    expect(atlas.getByText(/0 observer\./)).toBeInTheDocument();
    expect(atlas.queryByText("params ключа · чужая сущность")).toBeNull();
  });

  it("сущность Избранное переключает ячейку на FavoriteIds", async () => {
    const user = userEvent.setup();
    render(<QueryCachePage />);
    await user.click(
      within(atlasSection()).getByRole("button", { name: "Избранное" }),
    );
    const atlas = within(atlasSection());
    expect(
      atlas.getAllByText('["tracks","favorites",username]').length,
    ).toBeGreaterThan(0);
    expect(atlas.getByText("сердца / Мои треки")).toBeInTheDocument();
    expect(atlas.getByText(/optimistic toggle пишет сюда/)).toBeInTheDocument();
  });

  it("сущность Плеер — не RQ ячейка без observer", async () => {
    const user = userEvent.setup();
    render(<QueryCachePage />);
    await user.click(
      within(atlasSection()).getByRole("button", { name: "Плеер" }),
    );
    const atlas = within(atlasSection());
    expect(atlas.getByText("Zustand")).toBeInTheDocument();
    expect(atlas.getByText(/0 observer\./)).toBeInTheDocument();
    expect(
      atlas.getAllByText("единица — чужая: TrackById").length,
    ).toBeGreaterThan(0);
  });

  it("Session — нет канона и observer, logout сбрасывает личный ключ", async () => {
    const user = userEvent.setup();
    render(<QueryCachePage />);
    await user.click(chip("Session · сессия"));
    const atlas = within(atlasSection());
    expect(atlas.getByText(/0 observer\./)).toBeInTheDocument();
    expect(
      atlas.getByText("канон — свой нет на ячейке, не конус"),
    ).toBeInTheDocument();
    expect(
      atlas.getByText("нет входящего ребра внутри сущности"),
    ).toBeInTheDocument();
    expect(
      atlas.getByText("нет исходящего ребра внутри сущности"),
    ).toBeInTheDocument();
    expect(
      atlas.getByText("logout снимает личный ключ (clear всего клиента)"),
    ).toBeInTheDocument();
    expect(atlas.queryByText("params ключа · чужая сущность")).toBeNull();
  });

  it("TrackIndexes показывает, что полнота persist тянется из TrackById", async () => {
    const user = userEvent.setup();
    render(<QueryCachePage />);
    await user.click(chip("TrackIndexes · срезы"));
    const atlas = within(atlasSection());
    expect(atlas.getByText(/полнота persist/)).toBeInTheDocument();
    expect(
      atlas.getByText(
        "сама не пишет чужие. posting дописывает list; сверка — скан byId.",
      ),
    ).toBeInTheDocument();
  });

  it("выбор канонической записи открывает таблицы примера", async () => {
    const user = userEvent.setup();
    render(<QueryCachePage />);
    await user.click(
      within(atlasSection()).getByRole("button", { name: /пишет → · канон/ }),
    );
    expect(
      screen.getByText(
        "канон · карточка страницы → тело единицы · 1:1 upsert ключа",
      ),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Dance Monkey").length).toBeGreaterThan(0);
  });

  it("запись без примера печатает заглушку", async () => {
    const user = userEvent.setup();
    render(<QueryCachePage />);
    await user.click(
      within(atlasSection()).getByRole("button", {
        name: /артист карточки → potential/,
      }),
    );
    expect(
      screen.getByText("для этого ребра таблиц примера нет"),
    ).toBeInTheDocument();
  });

  it("чтение от ячейки печатает роль «отсюда читают →»", async () => {
    const user = userEvent.setup();
    render(<QueryCachePage />);
    await user.click(chip("TrackById · единица"));
    await user.click(
      within(atlasSection()).getByRole("button", {
        name: /отсюда читают → · черновик/,
      }),
    );
    expect(
      screen.getByText("гидратация TrackIds × ById → Draft · без тела drop"),
    ).toBeInTheDocument();
  });

  it("слот TrackById получает запись из TrackList", async () => {
    const user = userEvent.setup();
    render(<QueryCachePage />);
    await user.click(chip("TrackById · единица"));
    await user.click(
      within(atlasSection()).getByRole("button", {
        name: /карточка страницы → тело единицы/,
      }),
    );
    expect(
      screen.getByText(
        "канон · карточка страницы → тело единицы · 1:1 upsert ключа",
      ),
    ).toBeInTheDocument();
  });

  // Полная страница монтирует DSM-матрицу, Atlas, Pomsets и XState-плеер —
  // в jsdom это 5–16 с (см. замечание к query-cache в роадмапе). Здесь и ниже
  // нужен запас сверх общего testTimeout проекта.
  it("XState-плеер встроен в страницу", { timeout: 30000 }, async () => {
    render(<QueryCachePage />);
    expect(screen.getByText("XState 4 · диаграмма")).toBeInTheDocument();
    await screen.findByText(/XOR фокус: Catalog/);
    expect(
      screen.getByRole("button", { name: "RESET занятости" }),
    ).toBeInTheDocument();
  });

  it("неизвестная ячейка — компонент графа рендерит null", () => {
    const onPickCell = vi.fn();
    const onPickLink = vi.fn();
    const onPickEntity = vi.fn();
    const { container } = render(
      <QueryCacheGraph
        pick={"нет-такого" as CacheCellId}
        onPickCell={onPickCell}
        onPickLink={onPickLink}
        onPickEntity={onPickEntity}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
