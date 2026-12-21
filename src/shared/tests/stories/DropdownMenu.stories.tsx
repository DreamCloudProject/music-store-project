import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps, ReactNode } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { Button } from "../../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../ui/dropdown-menu";

function DropdownMenuSurface({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-app-bg p-10 text-fg">{children}</div>;
}

type DropdownMenuStoryArgs = ComponentProps<typeof DropdownMenu> & {
  triggerLabel: string;
  firstItemLabel: string;
  secondItemLabel: string;
  disabledItemLabel: string;
  showDisabledItem: boolean;
};

const meta = {
  title: "Shared/UI/DropdownMenu",
  component: DropdownMenu,
  tags: ["autodocs"],
  args: {
    children: null,
    triggerLabel: "Действия",
    firstItemLabel: "Добавить в очередь",
    secondItemLabel: "Открыть альбом",
    disabledItemLabel: "Недоступное действие",
    showDisabledItem: true,
  },
  argTypes: {
    triggerLabel: {
      control: "text",
      description: "Текст кнопки, открывающей меню.",
    },
    firstItemLabel: {
      control: "text",
      description: "Первый пункт меню (получает фокус при открытии).",
    },
    secondItemLabel: {
      control: "text",
      description: "Второй пункт меню.",
    },
    disabledItemLabel: {
      control: "text",
      description: "Текст недоступного пункта меню.",
    },
    showDisabledItem: {
      control: "boolean",
      description: "Показывать недоступный пункт после разделителя.",
    },
    children: { control: false, table: { disable: true } },
    open: {
      control: false,
      table: { disable: true },
      description:
        "Управляемое состояние не используется: Playground открывает меню триггером.",
    },
    defaultOpen: { control: false, table: { disable: true } },
    onOpenChange: { control: false, table: { disable: true } },
    modal: {
      control: false,
      table: { disable: true },
      description:
        "Меню остаётся немодальным: корневой примитив по умолчанию использует modal=false.",
    },
    dir: { control: false, table: { disable: true } },
  },
  render: (args) => (
    <DropdownMenuSurface>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button>{args.triggerLabel}</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuLabel>Трек</DropdownMenuLabel>
          <DropdownMenuItem>{args.firstItemLabel}</DropdownMenuItem>
          <DropdownMenuItem>{args.secondItemLabel}</DropdownMenuItem>
          {args.showDisabledItem ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem disabled>
                {args.disabledItemLabel}
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </DropdownMenuSurface>
  ),
} satisfies Meta<DropdownMenuStoryArgs>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const trigger = canvas.getByRole("button", { name: args.triggerLabel });

    await expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");

    trigger.focus();
    await userEvent.keyboard("{Enter}");

    const firstItem = await body.findByRole("menuitem", {
      name: args.firstItemLabel,
    });
    await waitFor(() => {
      expect(firstItem).toHaveFocus();
    });

    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => {
      expect(
        body.getByRole("menuitem", { name: args.secondItemLabel }),
      ).toHaveFocus();
    });

    if (args.showDisabledItem) {
      await userEvent.keyboard("{ArrowDown}");
      const disabledItem = body.getByRole("menuitem", {
        name: args.disabledItemLabel,
      });
      await expect(disabledItem).toHaveAttribute("data-disabled");
    }

    await userEvent.keyboard("{Escape}");
    await waitFor(() => {
      expect(body.queryByRole("menu")).not.toBeInTheDocument();
    });
  },
};
