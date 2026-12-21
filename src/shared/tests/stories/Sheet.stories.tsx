import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps, ReactNode } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { Button } from "../../ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "../../ui/sheet";

function SheetSurface({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-app-bg p-10 text-fg">{children}</div>;
}

type SheetStoryArgs = ComponentProps<typeof Sheet> & {
  triggerLabel: string;
  sheetTitle: string;
  sheetDescription: string;
  bodyText: string;
  side: "top" | "right" | "bottom" | "left";
};

const meta = {
  title: "Shared/UI/Sheet",
  component: Sheet,
  tags: ["autodocs"],
  args: {
    children: null,
    triggerLabel: "Настройки",
    sheetTitle: "Настройки плеера",
    sheetDescription: "Параметры воспроизведения музыки.",
    bodyText:
      "Выберите качество звука и поведение плеера при запуске приложения.",
    side: "right",
  },
  argTypes: {
    triggerLabel: {
      control: "text",
      description: "Текст кнопки, открывающей панель.",
    },
    sheetTitle: {
      control: "text",
      description: "Заголовок SheetTitle, он же доступное имя диалога.",
    },
    sheetDescription: {
      control: "text",
      description: "Описание SheetDescription для доступного описания диалога.",
    },
    bodyText: {
      control: "text",
      description: "Дополнительный текст в теле панели.",
    },
    side: {
      control: "select",
      options: ["top", "right", "bottom", "left"],
      description: "Сторона экрана, с которой выезжает панель.",
    },
    children: { control: false, table: { disable: true } },
    open: {
      control: false,
      table: { disable: true },
      description:
        "Управляемое состояние не используется: панель открывается триггером.",
    },
    defaultOpen: { control: false, table: { disable: true } },
    onOpenChange: { control: false, table: { disable: true } },
    modal: {
      control: false,
      table: { disable: true },
      description:
        "Диалог остаётся модальным: фон не скрывается вручную, семантика Radix сохраняется.",
    },
  },
  render: (args) => (
    <SheetSurface>
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="outline">{args.triggerLabel}</Button>
        </SheetTrigger>
        <SheetContent side={args.side}>
          <SheetHeader>
            <SheetTitle>{args.sheetTitle}</SheetTitle>
            <SheetDescription>{args.sheetDescription}</SheetDescription>
          </SheetHeader>
          <p className="mt-4 text-sm">{args.bodyText}</p>
        </SheetContent>
      </Sheet>
    </SheetSurface>
  ),
} satisfies Meta<SheetStoryArgs>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const trigger = canvas.getByRole("button", { name: args.triggerLabel });

    await userEvent.click(trigger);

    const dialog = await body.findByRole("dialog", {
      name: args.sheetTitle,
    });
    await expect(dialog).toHaveAccessibleDescription(args.sheetDescription);
    await expect(body.getByText(args.bodyText)).toBeVisible();
    await expect(
      canvasElement.ownerDocument.querySelector('[data-slot="sheet-overlay"]'),
    ).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");
    await waitFor(() => {
      expect(body.queryByRole("dialog")).not.toBeInTheDocument();
    });
    await waitFor(() => {
      expect(trigger).toHaveFocus();
    });
  },
};
