import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { QueryCacheXstatePlayer } from "../../ui/QueryCacheXstatePlayer";
import type { CacheCellId } from "../../ui/cache-graph-model";

vi.mock("elkjs", async () => {
  const { mockElkjsFactory } = await import("./mock-elkjs");
  return mockElkjsFactory();
});

function renderPlayer(props?: {
  cell?: CacheCellId;
  link?: string;
  center?: { kind: "node" | "edge"; id: string };
}) {
  const onPickNode = vi.fn();
  const onPickLink = vi.fn();
  render(
    <QueryCacheXstatePlayer
      cell={props?.cell ?? "list"}
      link={props?.link}
      center={props?.center ?? { kind: "node", id: "list" }}
      onPickNode={onPickNode}
      onPickLink={onPickLink}
    />,
  );
  return { onPickNode, onPickLink };
}

async function waitForLayout() {
  await waitFor(() =>
    expect(screen.queryByText("раскладка ELK…")).not.toBeInTheDocument(),
  );
}

function enabledButton(name: string | RegExp) {
  const candidates = screen.getAllByRole("button", { name });
  const enabled = candidates.find((button) => !button.hasAttribute("disabled"));
  expect(enabled, `нет активной кнопки ${String(name)}`).toBeDefined();
  return enabled!;
}

function nodeButton(text: string) {
  const button = screen
    .getAllByRole("button")
    .find((element) => element.textContent?.includes(text));
  expect(button, `нет узла ${text}`).toBeDefined();
  return button!;
}

describe("QueryCacheXstatePlayer", () => {
  it("рисует раскладку и печатает состояние машин", async () => {
    renderPlayer();
    expect(screen.getByText("XState 4 · диаграмма")).toBeInTheDocument();
    await waitForLayout();
    expect(screen.getByText(/XOR фокус: Catalog/)).toBeInTheDocument();
    expect(screen.getByText(/занятость: nav/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "RESET занятости" }),
    ).toBeInTheDocument();
  });

  it("PAGE от токена фокуса включает канон в трёх клетках", async () => {
    const user = userEvent.setup();
    renderPlayer();
    await waitForLayout();
    await user.click(enabledButton("PAGE"));
    expect(
      screen.getByText(
        /занятость:.*list\.canon.*byId\.units.*indexes\.posting/,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/XOR фокус: TrackList/)).toBeInTheDocument();
  });

  it("UPSERT уводит токен фокуса в TrackById", async () => {
    const user = userEvent.setup();
    renderPlayer();
    await waitForLayout();
    await user.click(enabledButton("PAGE"));
    await user.click(enabledButton("UPSERT"));
    expect(screen.getByText(/XOR фокус: TrackById/)).toBeInTheDocument();
    expect(screen.getByText(/занятость:.*list\.canon/)).toBeInTheDocument();
  });

  it("RESET занятости возвращает ячейки в empty", async () => {
    const user = userEvent.setup();
    renderPlayer();
    await waitForLayout();
    await user.click(enabledButton("PAGE"));
    await user.click(screen.getByRole("button", { name: "RESET занятости" }));
    expect(
      screen.getByText(/занятость:.*list\.empty.*byId\.empty.*indexes\.empty/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /токен · TrackList\. голубые — пишет\/читает, оранжевые — XOR/,
      ),
    ).toBeInTheDocument();
  });

  it("клик по узлам графа зовет onPickNode", async () => {
    const user = userEvent.setup();
    const { onPickNode } = renderPlayer();
    await waitForLayout();
    await user.click(nodeButton("TrackById"));
    expect(onPickNode).toHaveBeenCalledWith("byid");
    await user.click(nodeButton("Трек"));
    expect(onPickNode).toHaveBeenCalledWith("entity:track");
    await user.click(nodeButton("Главная"));
    expect(onPickNode).toHaveBeenCalledWith("screen:home");
  });

  it("выбранное ребро данных печатает его роль", async () => {
    renderPlayer({ link: "list-byid-body" });
    await waitForLayout();
    expect(
      screen.getByText(/пишет → · канон · карточка страницы → тело единицы/),
    ).toBeInTheDocument();
  });

  it("выбранный XOR-путь печатает событие и фокус", async () => {
    renderPlayer({ link: "xor:Catalog|PAGE|TrackList" });
    await waitForLayout();
    expect(screen.getByText(/XOR PAGE · фокус Catalog/)).toBeInTheDocument();
  });

  it("неизвестная метка узла падает в живую подсказку", async () => {
    renderPlayer({ center: { kind: "node", id: "нет-такого" } });
    await waitForLayout();
    expect(
      screen.getByText(
        /голубое — путь пишет\/читает от токена атласа\. оранжевое — событие XOR с текущего фокуса/,
      ),
    ).toBeInTheDocument();
  });

  it("ошибка ELK печатает сообщение, а не диаграмму", async () => {
    (globalThis as { __vizElkFail?: boolean }).__vizElkFail = true;
    try {
      renderPlayer();
      await waitFor(() =>
        expect(screen.getByText("ELK layout failed")).toBeInTheDocument(),
      );
      expect(screen.queryByRole("button", { name: /TrackById/ })).toBeNull();
    } finally {
      delete (globalThis as { __vizElkFail?: boolean }).__vizElkFail;
    }
  });
});
