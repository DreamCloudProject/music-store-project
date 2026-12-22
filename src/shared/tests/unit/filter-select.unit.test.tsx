import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { FilterSelect } from "../../ui/filter-select";

const options = [
  { value: "rock", label: "Рок" },
  { value: "pop", label: "Поп" },
];

describe("FilterSelect", () => {
  it("shows normalized multiselect count and trigger aria-label", () => {
    render(
      <FilterSelect
        multiselect
        options={options}
        triggerLabel="жанру"
        value="rock"
        selected={["pop"]}
        onValueChange={vi.fn()}
        onSelectedChange={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("button", { name: "жанру, 2 в наборе" }),
    ).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
  });

  it.each([
    { multiselect: false, showControls: false },
    { multiselect: true, showControls: false },
    { multiselect: false, showControls: true },
    { multiselect: true, showControls: true },
  ])(
    "оформляет индикатор при multiselect=$multiselect и showControls=$showControls",
    async ({ multiselect, showControls }) => {
      const user = userEvent.setup();
      const selectionProps = multiselect
        ? {
            multiselect: true as const,
            selected: [],
            onSelectedChange: vi.fn(),
          }
        : { multiselect: false as const, onValueChange: vi.fn() };

      render(
        <FilterSelect
          {...selectionProps}
          options={options}
          triggerLabel="жанру"
          showControls={showControls}
        />,
      );

      await user.click(screen.getByRole("button", { name: "жанру" }));

      const item = await screen.findByRole(
        multiselect ? "menuitemcheckbox" : "menuitemradio",
        { name: "Рок" },
      );

      if (showControls) {
        expect(item).toHaveClass(
          "pl-[31px]",
          multiselect ? "[&>span]:rounded-sm" : "[&>span]:rounded-full",
        );
        expect(item).not.toHaveClass("[&>span]:hidden");
      } else {
        expect(item).toHaveClass("pl-0", "[&>span]:hidden");
        expect(item).not.toHaveClass("[&>span]:rounded-sm");
        expect(item).not.toHaveClass("[&>span]:rounded-full");
      }
    },
  );

  it("calls both callbacks when single-select value changes", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const onSelectedChange = vi.fn();

    render(
      <FilterSelect
        multiselect={false}
        options={options}
        triggerLabel="жанру"
        value="rock"
        selected={["rock"]}
        onValueChange={onValueChange}
        onSelectedChange={onSelectedChange}
      />,
    );

    await user.click(screen.getByRole("button", { name: "жанру" }));
    await user.click(screen.getByText("Поп"));

    expect(onValueChange).toHaveBeenCalledWith("pop");
    expect(onSelectedChange).toHaveBeenCalledWith(["pop"]);
  });

  it("toggles multiselect item and keeps the first selected value synchronized", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const onSelectedChange = vi.fn();

    render(
      <FilterSelect
        multiselect
        options={options}
        triggerLabel="жанру"
        value="rock"
        selected={["rock", "pop"]}
        onValueChange={onValueChange}
        onSelectedChange={onSelectedChange}
      />,
    );

    await user.click(screen.getByRole("button", { name: "жанру, 2 в наборе" }));
    await user.click(screen.getByText("Рок"));

    expect(onSelectedChange).toHaveBeenCalledWith(["pop"]);
    expect(onValueChange).toHaveBeenCalledWith("pop");
  });
});

describe("FilterSelect: aria-label и сброс выбора", () => {
  it("использует явный aria-label триггера в одиночном режиме", () => {
    render(
      <FilterSelect
        multiselect={false}
        options={options}
        triggerLabel="году выпуска"
        aria-label="Выбрать порядок по году выпуска"
        onValueChange={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Выбрать порядок по году выпуска" }),
    ).toBeInTheDocument();
  });

  it("отдаёт приоритет aria-label над счётчиком в мультиселект-режиме", () => {
    render(
      <FilterSelect
        multiselect
        options={options}
        triggerLabel="жанру"
        aria-label="Выбрать жанр"
        selected={["rock", "pop"]}
        onSelectedChange={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Выбрать жанр" }),
    ).toBeInTheDocument();
  });

  it("сбрасывает одиночный выбор повторным кликом по выбранному пункту", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    render(
      <FilterSelect
        multiselect={false}
        options={options}
        triggerLabel="жанру"
        value="rock"
        onValueChange={onValueChange}
      />,
    );

    await user.click(screen.getByRole("button", { name: "жанру" }));
    await user.click(await screen.findByRole("menuitemradio", { name: "Рок" }));

    expect(onValueChange).toHaveBeenCalledWith("");
  });
});

describe("FilterSelect: загрузка и подгрузка страниц", () => {
  it("показывает заглушки и aria-busy при isPending", async () => {
    const user = userEvent.setup();

    render(
      <FilterSelect
        multiselect
        options={[]}
        triggerLabel="жанру"
        selected={[]}
        onSelectedChange={vi.fn()}
        isPending
      />,
    );

    await user.click(screen.getByRole("button", { name: "жанру" }));

    const menu = await screen.findByRole("menu");
    expect(menu).toHaveAttribute("aria-busy", "true");
    expect(menu.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(5);
  });

  it("запрашивает следующую страницу, если список не прокручивается", async () => {
    const user = userEvent.setup();
    const onEndReached = vi.fn();

    render(
      <FilterSelect
        multiselect
        options={options}
        triggerLabel="жанру"
        selected={[]}
        onSelectedChange={vi.fn()}
        hasNextPage
        onEndReached={onEndReached}
      />,
    );

    await user.click(screen.getByRole("button", { name: "жанру" }));
    await screen.findByRole("menuitemcheckbox", { name: "Рок" });

    await waitFor(() => expect(onEndReached).toHaveBeenCalledTimes(1));
  });

  it("не запрашивает страницу без hasNextPage", async () => {
    const user = userEvent.setup();
    const onEndReached = vi.fn();

    render(
      <FilterSelect
        multiselect
        options={options}
        triggerLabel="жанру"
        selected={[]}
        onSelectedChange={vi.fn()}
        onEndReached={onEndReached}
      />,
    );

    await user.click(screen.getByRole("button", { name: "жанру" }));
    await screen.findByRole("menuitemcheckbox", { name: "Рок" });
    await waitFor(() =>
      expect(screen.getByRole("menuitemcheckbox", { name: "Поп" })),
    );

    expect(onEndReached).not.toHaveBeenCalled();
  });

  it("не подгружает страницу во время isFetchingNextPage", async () => {
    const user = userEvent.setup();
    const onEndReached = vi.fn();

    render(
      <FilterSelect
        multiselect
        options={options}
        triggerLabel="жанру"
        selected={[]}
        onSelectedChange={vi.fn()}
        hasNextPage
        isFetchingNextPage
        onEndReached={onEndReached}
      />,
    );

    await user.click(screen.getByRole("button", { name: "жанру" }));
    await screen.findByRole("menuitemcheckbox", { name: "Рок" });
    await waitFor(() =>
      expect(screen.getByRole("menuitemcheckbox", { name: "Поп" })),
    );

    expect(onEndReached).not.toHaveBeenCalled();
  });
});

describe("FilterSelect: устаревшие и горизонтальные пункты", () => {
  it("приглушает пункты из placeholderValues", async () => {
    const user = userEvent.setup();

    render(
      <FilterSelect
        multiselect
        options={[...options, { value: "jazz", label: "Джаз" }]}
        triggerLabel="жанру"
        selected={["jazz"]}
        onSelectedChange={vi.fn()}
        placeholderValues={new Set(["jazz"])}
      />,
    );

    await user.click(screen.getByRole("button", { name: "жанру, 1 в наборе" }));

    const staleItem = await screen.findByRole("menuitemcheckbox", {
      name: "Джаз",
    });
    expect(staleItem.parentElement).toHaveClass("opacity-80");
    expect(staleItem.querySelector("[data-stale-refetch]")).not.toBeNull();
  });

  it("раскладывает пункты горизонтально с шириной ленты по числу опций", async () => {
    const user = userEvent.setup();
    render(
      <FilterSelect
        multiselect={false}
        options={options}
        triggerLabel="году"
        horizontal
        onValueChange={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: "году" }));
    await screen.findByRole("menuitemradio", { name: "Рок" });

    const list = document.querySelector(".tracks-filter-list");
    expect(list).toHaveStyle({ width: "280px", height: "1.2em" });
  });
});

describe("FilterSelect: preferDrag", () => {
  function renderDragSelect() {
    return render(
      <FilterSelect
        multiselect
        options={options}
        triggerLabel="жанру"
        selected={[]}
        onSelectedChange={vi.fn()}
        preferDrag
      />,
    );
  }

  function tap(trigger: HTMLElement, fromX: number, toX: number) {
    fireEvent.pointerDown(trigger, {
      button: 0,
      pointerId: 1,
      clientX: fromX,
      clientY: 10,
    });
    fireEvent.pointerMove(window, {
      pointerId: 1,
      clientX: toX,
      clientY: 10,
    });
    fireEvent.pointerUp(trigger, {
      button: 0,
      pointerId: 1,
      clientX: toX,
      clientY: 10,
    });
  }

  it("открывает меню тапом без сдвига", () => {
    renderDragSelect();
    const trigger = screen.getByRole("button", { name: "жанру" });

    tap(trigger, 10, 10);

    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(trigger).toHaveAttribute("aria-expanded", "true");
  });

  it("не открывает меню при драге и закрывает открытое", async () => {
    const user = userEvent.setup();
    renderDragSelect();
    const trigger = screen.getByRole("button", { name: "жанру" });

    tap(trigger, 10, 50);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();

    await user.keyboard("{Escape}");

    fireEvent.keyDown(trigger, { key: "Enter" });
    expect(screen.getByRole("menu")).toBeInTheDocument();

    tap(trigger, 10, 50);
    await waitFor(() =>
      expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
    );
  });

  it("переключает меню клавишей Enter", () => {
    renderDragSelect();
    const trigger = screen.getByRole("button", { name: "жанру" });

    fireEvent.keyDown(trigger, { key: "Enter" });
    expect(screen.getByRole("menu")).toBeInTheDocument();

    fireEvent.keyDown(trigger, { key: " " });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});
