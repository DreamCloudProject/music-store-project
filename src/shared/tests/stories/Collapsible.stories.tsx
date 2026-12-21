import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps, ReactNode } from "react";
import { expect, userEvent, within } from "storybook/test";

import { Button } from "../../ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "../../ui/collapsible";

function CollapsibleSurface({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-app-bg p-10 text-fg">{children}</div>;
}

type CollapsibleStoryArgs = ComponentProps<typeof Collapsible> & {
  triggerLabel: string;
  contentText: string;
};

const meta = {
  title: "Shared/UI/Collapsible",
  component: Collapsible,
  tags: ["autodocs"],
  args: {
    children: null,
    defaultOpen: false,
    disabled: false,
    triggerLabel: "Об альбоме",
    contentText:
      "Альбом записан в Music Lab. Мастеринг выполнен в студии «Волна».",
  },
  argTypes: {
    defaultOpen: {
      control: "boolean",
      description:
        "Начальное состояние. Компонент остаётся неконтролируемым; для применения значения Playground перемонтирует дерево.",
    },
    disabled: {
      control: "boolean",
      description: "Отключает переключатель и раскрытие содержимого.",
    },
    triggerLabel: {
      control: "text",
      description: "Текст кнопки-переключателя.",
    },
    contentText: {
      control: "text",
      description: "Текст раскрываемой области.",
    },
    children: { control: false, table: { disable: true } },
    ref: { control: false, table: { disable: true } },
    open: {
      control: false,
      table: { disable: true },
      description:
        "Управляемое состояние не используется без onOpenChange, чтобы не заморозить компонент.",
    },
    onOpenChange: { control: false, table: { disable: true } },
  },
  render: (args) => (
    <CollapsibleSurface>
      <div className="max-w-md">
        <Collapsible
          key={`collapsible-${String(args.defaultOpen)}`}
          defaultOpen={args.defaultOpen}
          disabled={args.disabled}
        >
          <CollapsibleTrigger asChild>
            <Button variant="outline">{args.triggerLabel}</Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="pt-3 text-sm text-fg-muted">
            {args.contentText}
          </CollapsibleContent>
        </Collapsible>
      </div>
    </CollapsibleSurface>
  ),
} satisfies Meta<CollapsibleStoryArgs>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole("button", { name: args.triggerLabel });

    if (trigger.hasAttribute("disabled")) {
      await expect(trigger).toBeDisabled();
      return;
    }

    const initiallyExpanded = trigger.getAttribute("aria-expanded") === "true";

    trigger.focus();
    await userEvent.keyboard("{Enter}");

    await expect(trigger).toHaveAttribute(
      "aria-expanded",
      initiallyExpanded ? "false" : "true",
    );

    if (initiallyExpanded) {
      await expect(
        canvas.queryByText(args.contentText),
      ).not.toBeInTheDocument();
    } else {
      await expect(canvas.getByText(args.contentText)).toBeVisible();
    }
  },
};
