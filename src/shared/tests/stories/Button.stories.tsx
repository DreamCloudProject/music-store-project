import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import { Button } from "../../ui/button";

function ButtonSurface({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-app-bg p-10 text-fg">{children}</div>;
}

const meta = {
  title: "Shared/UI/Button",
  component: Button,
  tags: ["autodocs"],
  args: {
    children: "Кнопка",
    variant: "default",
    size: "default",
    type: "button",
    disabled: false,
    onClick: fn(),
  },
  argTypes: {
    variant: {
      control: "select",
      options: [
        "default",
        "destructive",
        "outline",
        "secondary",
        "ghost",
        "link",
        "auth",
        "auth-outline",
      ],
      description: "Визуальный вариант кнопки из `buttonVariants`.",
    },
    size: {
      control: "select",
      options: ["default", "sm", "lg", "icon", "auth"],
      description:
        "Размер. Для `auth`/`auth-outline` по умолчанию подставляется `auth`.",
    },
    type: {
      control: "inline-radio",
      options: ["button", "submit", "reset"],
      description:
        "Нативный `type`. Вне формы оставляйте `button`, в форме — `submit`.",
    },
    disabled: { control: "boolean" },
    children: {
      control: "text",
      description: "Текст или иконка внутри кнопки.",
    },
    asChild: {
      control: false,
      description: "Рендер дочернего элемента через Radix Slot.",
    },
    onClick: { control: false },
  },
  render: (args) => (
    <ButtonSurface>
      <div className="max-w-[360px]">
        <Button {...args} />
      </div>
    </ButtonSurface>
  ),
} satisfies Meta<typeof Button>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const label = typeof args.children === "string" ? args.children : "Кнопка";
    const button = canvas.getByRole("button", { name: label });
    await expect(button).toHaveAttribute("data-slot", "button");
    await expect(button).toHaveAttribute("type", "button");
    if (!args.disabled) {
      await userEvent.click(button);
      await expect(args.onClick).toHaveBeenCalledOnce();
    }
  },
};

export const SubmitInForm: Story = {
  args: {
    children: "Войти",
    type: "submit",
    variant: "auth",
  },
  render: (args) => (
    <ButtonSurface>
      <form
        className="max-w-[360px]"
        onSubmit={(event) => event.preventDefault()}
      >
        <Button {...args} />
      </form>
    </ButtonSurface>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("button", { name: "Войти" })).toHaveAttribute(
      "type",
      "submit",
    );
  },
};

export const AsChild: Story = {
  args: {
    children: "Открыть каталог",
    variant: "outline",
    asChild: true,
  },
  render: (args) => (
    <ButtonSurface>
      <Button {...args}>
        <a href="#catalog">Открыть каталог</a>
      </Button>
    </ButtonSurface>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const link = canvas.getByRole("link", { name: "Открыть каталог" });
    await expect(link).toHaveAttribute("data-slot", "button");
    await expect(link.tagName).toBe("A");
  },
};

export const AllVariants: Story = {
  render: () => (
    <ButtonSurface>
      <div className="flex max-w-[360px] flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <Button variant="default">Default</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="destructive">Destructive</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="link">Link</Button>
        </div>
        <Button variant="auth">Войти</Button>
        <Button variant="auth-outline">Зарегистрироваться</Button>
      </div>
    </ButtonSurface>
  ),
};
