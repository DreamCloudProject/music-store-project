import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";

import { Input } from "../../ui/input";

function InputSurface({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-app-bg p-10 text-fg">{children}</div>;
}

const meta = {
  title: "Shared/UI/Input",
  component: Input,
  tags: ["autodocs"],
  args: {
    variant: "underline",
    type: "text",
    placeholder: "Почта",
    "aria-label": "Почта",
    defaultValue: "",
    disabled: false,
    readOnly: false,
    "aria-invalid": false,
  },
  argTypes: {
    variant: {
      control: "inline-radio",
      options: ["underline", "default"],
      description: "Подчёркнутый (формы входа) или коробочный вариант.",
    },
    type: {
      control: "select",
      options: ["text", "email", "password", "search", "tel", "url", "number"],
      description: "Нативный `type` поля.",
    },
    placeholder: { control: "text" },
    defaultValue: {
      control: "text",
      description: "Неконтроливаемое значение: ввод не блокируется.",
    },
    disabled: { control: "boolean" },
    readOnly: { control: "boolean" },
    "aria-invalid": {
      control: "boolean",
      description: "Помечает поле как ошибочное для скринридеров.",
    },
    "aria-label": {
      control: "text",
      description: "Доступное имя, если рядом нет `<label>`.",
    },
  },
  render: (args) => (
    <InputSurface>
      <div className="max-w-[360px]">
        <Input {...args} />
      </div>
    </InputSurface>
  ),
} satisfies Meta<typeof Input>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const label =
      typeof args["aria-label"] === "string" ? args["aria-label"] : "Почта";
    const input = canvas.getByRole("textbox", { name: label });
    await expect(input).toHaveAttribute("data-slot", "input");
    if (!args.disabled && !args.readOnly) {
      await userEvent.clear(input);
      await userEvent.type(input, "fan@example.com");
      await expect(input).toHaveValue("fan@example.com");
    }
  },
};

export const WithLabelAndError: Story = {
  render: () => (
    <InputSurface>
      <div className="flex max-w-[360px] flex-col gap-1.5">
        <label className="text-sm font-medium" htmlFor="input-email-error">
          Почта
        </label>
        <Input
          id="input-email-error"
          type="email"
          variant="underline"
          defaultValue="fan@"
          aria-invalid
          aria-describedby="input-email-error-message"
        />
        <p
          id="input-email-error-message"
          className="text-sm text-destructive"
          role="alert"
        >
          Введите адрес вида name@example.com
        </p>
      </div>
    </InputSurface>
  ),
};

export const Underline: Story = {
  args: {
    variant: "underline",
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole("textbox", { name: "Почта" });
    await expect(input).toHaveAttribute("data-slot", "input");
  },
};

export const DefaultBox: Story = {
  args: {
    variant: "default",
    placeholder: "Название плейлиста",
    "aria-label": "Название плейлиста",
  },
};
