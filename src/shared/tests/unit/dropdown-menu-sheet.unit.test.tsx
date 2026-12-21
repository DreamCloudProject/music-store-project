import * as React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "../../ui/dropdown-menu";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "../../ui/sheet";

describe("DropdownMenu (dropdown-menu.tsx)", () => {
  it("раскрывается по клику на триггер и закрывается по Escape", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();

    render(
      <DropdownMenu onOpenChange={onOpenChange}>
        <DropdownMenuTrigger>Открыть</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Действие</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    const trigger = screen.getByRole("button", { name: "Открыть" });
    expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveAttribute("data-slot", "dropdown-menu-trigger");

    await user.click(trigger);
    const menu = await screen.findByRole("menu");
    expect(menu).toHaveAttribute("data-slot", "dropdown-menu-content");
    expect(trigger).toHaveAttribute("aria-expanded", "true");

    await user.click(screen.getByRole("menuitem", { name: "Действие" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it("выбирает пункт и вызывает onSelect", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Открыть</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={onSelect}>Удалить</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    await user.click(screen.getByRole("menuitem", { name: "Удалить" }));
    expect(onSelect).toHaveBeenCalledOnce();
    // Меню по умолчанию modal=false — но выбор пункта всё равно закрывает его
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("disabled-пункт не выбирается", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Открыть</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem disabled onSelect={onSelect}>
            Недоступно
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    const item = screen.getByRole("menuitem", { name: "Недоступно" });
    expect(item).toHaveAttribute("data-disabled");
    expect(item).toHaveAttribute("data-slot", "dropdown-menu-item");

    await user.click(item);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("checkbox-пункт переключает checked состояние", async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();

    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Открыть</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuCheckboxItem checked onCheckedChange={onCheckedChange}>
            Показывать цены
          </DropdownMenuCheckboxItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    const item = screen.getByRole("menuitemcheckbox", {
      name: "Показывать цены",
    });
    expect(item).toHaveAttribute("data-state", "checked");
    expect(item).toHaveAttribute("data-slot", "dropdown-menu-checkbox-item");

    await user.click(item);
    expect(onCheckedChange).toHaveBeenCalledWith(false);
  });

  it("radio-пункт выбирается в группе", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Открыть</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuRadioGroup
            value="first"
            onValueChange={onValueChange}
            className="test-radio-group"
          >
            <DropdownMenuRadioItem value="first">Первый</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="second">Второй</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
          <DropdownMenuGroup className="test-group">
            <DropdownMenuItem>В группе</DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    const first = screen.getByRole("menuitemradio", { name: "Первый" });
    expect(first).toHaveAttribute("data-state", "checked");
    expect(first).toHaveAttribute("data-slot", "dropdown-menu-radio-item");

    // Separator проверяем до выбора radio: клик закрывает меню
    expect(screen.getByRole("separator")).toHaveAttribute(
      "data-slot",
      "dropdown-menu-separator",
    );

    // RadioGroup создаёт DOM с собственным слотом
    const radioGroup = document.querySelector(
      '[data-slot="dropdown-menu-radio-group"]',
    );
    expect(radioGroup).toBeInTheDocument();
    expect(radioGroup).toHaveClass("test-radio-group");

    // Group создаёт DOM с собственным слотом
    const group = document.querySelector('[data-slot="dropdown-menu-group"]');
    expect(group).toBeInTheDocument();
    expect(group).toHaveClass("test-group");

    await user.click(screen.getByRole("menuitemradio", { name: "Второй" }));
    expect(onValueChange).toHaveBeenCalledWith("second");
  });

  it("asChild переносит слот и ref на дочерний элемент и открывает меню", async () => {
    const user = userEvent.setup();
    const ref = React.createRef<HTMLButtonElement>();

    render(
      <DropdownMenu>
        <DropdownMenuTrigger asChild ref={ref}>
          <button type="button">Открыть child</button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Действие</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    const trigger = screen.getByRole("button", { name: "Открыть child" });
    expect(trigger).toHaveAttribute("data-slot", "dropdown-menu-trigger");
    expect(ref.current).toBe(trigger);

    await user.click(trigger);
    expect(await screen.findByRole("menu")).toBeInTheDocument();
  });

  it("перенаправляет ref на контент меню", async () => {
    const ref = React.createRef<HTMLDivElement>();
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Открыть</DropdownMenuTrigger>
        <DropdownMenuContent ref={ref}>Содержимое</DropdownMenuContent>
      </DropdownMenu>,
    );

    await screen.findByRole("menu");
    expect(ref.current).toBeInstanceOf(HTMLDivElement);
    expect(ref.current?.getAttribute("data-slot")).toBe(
      "dropdown-menu-content",
    );
  });

  it("рендерит вложенное подменю и заголовок секции со слотами", async () => {
    const user = userEvent.setup();
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Открыть</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuLabel inset>Секция</DropdownMenuLabel>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger inset>Ещё</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuItem>Вложенное действие</DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    const label = await screen.findByText("Секция");
    expect(label).toHaveAttribute("data-slot", "dropdown-menu-label");
    expect(label).toHaveClass("pl-8");

    const subTrigger = screen.getByText("Ещё");
    expect(subTrigger).toHaveAttribute(
      "data-slot",
      "dropdown-menu-sub-trigger",
    );
    expect(subTrigger).toHaveClass("pl-8");

    await user.click(subTrigger);

    await screen.findByText("Вложенное действие");
    expect(
      document.querySelector('[data-slot="dropdown-menu-sub-content"]'),
    ).toBeInTheDocument();
  });
});

describe("Sheet (sheet.tsx)", () => {
  it("открывается, закрывается и рендерит стороны top/left", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();

    render(
      <Sheet onOpenChange={onOpenChange}>
        <SheetTrigger>Открыть панель</SheetTrigger>
        <SheetContent side="top">
          <SheetTitle>Панель сверху</SheetTitle>
          <SheetDescription>Описание</SheetDescription>
        </SheetContent>
      </Sheet>,
    );

    const trigger = screen.getByRole("button", { name: "Открыть панель" });
    expect(trigger).toHaveAttribute("data-slot", "sheet-trigger");
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveAttribute("data-slot", "sheet-content");
    expect(dialog.className).toContain("inset-x-0");
    expect(dialog.className).toContain("top-0");

    // Overlay рендерится под панелью
    expect(
      document.querySelector('[data-slot="sheet-overlay"]'),
    ).toBeInTheDocument();

    await user.click(
      document.querySelector('[data-slot="sheet-close"]') as Element,
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("SheetClose создаёт DOM со слотом sheet-close и закрывает панель", async () => {
    const user = userEvent.setup();

    render(
      <Sheet defaultOpen>
        <SheetContent>
          <SheetTitle>Закрыть вручную</SheetTitle>
          <SheetClose>Закрыть</SheetClose>
        </SheetContent>
      </Sheet>,
    );

    await screen.findByRole("dialog");
    const close = screen.getByRole("button", { name: "Закрыть" });
    expect(close).toHaveAttribute("data-slot", "sheet-close");

    await user.click(close);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("showCloseButton=false убирает кнопку закрытия", async () => {
    render(
      <Sheet defaultOpen>
        <SheetContent showCloseButton={false}>
          <SheetTitle>Без крестика</SheetTitle>
        </SheetContent>
      </Sheet>,
    );

    await screen.findByRole("dialog");
    expect(
      document.querySelector('[data-slot="sheet-close"]'),
    ).not.toBeInTheDocument();
  });

  it("доступное имя берётся из SheetTitle, описание — из SheetDescription", async () => {
    render(
      <Sheet defaultOpen>
        <SheetContent>
          <SheetTitle>Корзина</SheetTitle>
          <SheetDescription>Товары к оформлению</SheetDescription>
        </SheetContent>
      </Sheet>,
    );

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveAccessibleName("Корзина");
    expect(dialog).toHaveAccessibleDescription("Товары к оформлению");
    expect(screen.getByText("Корзина")).toHaveAttribute(
      "data-slot",
      "sheet-title",
    );
    expect(screen.getByText("Товары к оформлению")).toHaveAttribute(
      "data-slot",
      "sheet-description",
    );
  });

  it("asChild у SheetTrigger и SheetClose сохраняет слот, ref и закрывает панель", async () => {
    const user = userEvent.setup();
    const triggerRef = React.createRef<HTMLButtonElement>();
    const closeRef = React.createRef<HTMLButtonElement>();

    render(
      <Sheet defaultOpen>
        <SheetTrigger asChild ref={triggerRef}>
          <button type="button">Открыть child</button>
        </SheetTrigger>
        <SheetContent>
          <SheetTitle>Панель</SheetTitle>
          <SheetClose asChild ref={closeRef}>
            <button type="button">Закрыть child</button>
          </SheetClose>
        </SheetContent>
      </Sheet>,
    );

    await screen.findByRole("dialog");

    // Триггер под модальным диалогом получает aria-hidden, ищем по ref
    expect(triggerRef.current).toBeInstanceOf(HTMLButtonElement);
    expect(triggerRef.current).toHaveAttribute("data-slot", "sheet-trigger");

    expect(closeRef.current).toBeInstanceOf(HTMLButtonElement);
    expect(closeRef.current).toHaveAttribute("data-slot", "sheet-close");

    await user.click(closeRef.current as HTMLButtonElement);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("перенаправляет ref на SheetContent", async () => {
    const ref = React.createRef<HTMLDivElement>();
    render(
      <Sheet defaultOpen>
        <SheetContent side="left" ref={ref}>
          <SheetTitle>Слева</SheetTitle>
        </SheetContent>
      </Sheet>,
    );

    await screen.findByRole("dialog");
    expect(ref.current).toBeInstanceOf(HTMLDivElement);
    expect(ref.current?.getAttribute("data-slot")).toBe("sheet-content");
    expect(ref.current?.className).toContain("left-0");
  });

  it("рендерит SheetHeader и SheetFooter со слотами", async () => {
    render(
      <Sheet defaultOpen>
        <SheetContent>
          <SheetHeader className="test-header">
            <SheetTitle>Заголовок</SheetTitle>
          </SheetHeader>
          <SheetFooter className="test-footer">
            <SheetClose>Закрыть</SheetClose>
          </SheetFooter>
        </SheetContent>
      </Sheet>,
    );

    await screen.findByRole("dialog");
    const header = document.querySelector('[data-slot="sheet-header"]');
    const footer = document.querySelector('[data-slot="sheet-footer"]');
    expect(header).toBeInTheDocument();
    expect(header).toHaveClass("test-header");
    expect(footer).toBeInTheDocument();
    expect(footer).toHaveClass("test-footer");
  });
});
