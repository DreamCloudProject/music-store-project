import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";

import { SearchField, type SearchFieldProps } from "../../ui/search-field";

function SearchFieldSurface({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#181818] p-10 text-white">{children}</div>
  );
}

function ControlledSearchField({
  value: valueProp,
  ...args
}: SearchFieldProps) {
  const [value, setValue] = useState(valueProp ?? "");

  return (
    <SearchField
      {...args}
      value={value}
      onChange={(event) => setValue(event.target.value)}
    />
  );
}

const meta = {
  title: "Shared/UI/SearchField",
  component: SearchField,
  tags: ["autodocs"],
  args: {
    value: "",
    placeholder: "Поиск",
    "aria-label": "Поиск по трекам",
    disabled: false,
  },
  argTypes: {
    value: {
      control: "text",
      description:
        "Контролируемое значение: ввод обновляет локальное состояние, а правка Controls перемонтирует обёртку.",
    },
    placeholder: { control: "text" },
    "aria-label": {
      control: "text",
      description: "Доступное имя поля поиска.",
    },
    disabled: { control: "boolean" },
    wrapperClassName: { control: false },
    iconButtonProps: { control: false },
  },
  render: (args) => (
    <SearchFieldSurface>
      <div className="max-w-[600px]">
        <SearchField {...args} />
      </div>
    </SearchFieldSurface>
  ),
} satisfies Meta<typeof SearchField>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => (
    <SearchFieldSurface>
      <div className="max-w-[600px]">
        <ControlledSearchField key={String(args.value ?? "")} {...args} />
      </div>
    </SearchFieldSurface>
  ),
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const label =
      typeof args["aria-label"] === "string"
        ? args["aria-label"]
        : "Поиск по трекам";
    const searchbox = canvas.getByRole("searchbox", { name: label });

    await expect(searchbox).toHaveAttribute("name", "search");
    await expect(
      canvas.getByRole("button", { name: "Искать" }),
    ).toHaveAttribute("type", "submit");

    if (!args.disabled) {
      await userEvent.type(searchbox, "rock");
      await expect(searchbox).toHaveValue("rock");
    }
  },
};

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      canvas.getByRole("searchbox", { name: "Поиск по трекам" }),
    ).toHaveAttribute("name", "search");
    await expect(
      canvas.getByRole("button", { name: "Искать" }),
    ).toHaveAttribute("type", "submit");
  },
};

export const WithOverrides: Story = {
  args: {
    wrapperClassName: "wrapper-test-class",
    className: "input-test-class",
    iconButtonProps: {
      "aria-label": "Запустить поиск",
      className: "icon-test-class",
      type: "button",
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const searchbox = canvas.getByRole("searchbox", {
      name: "Поиск по трекам",
    });
    const button = canvas.getByRole("button", { name: "Запустить поиск" });

    await expect(searchbox).toHaveClass("input-test-class");
    await expect(searchbox.closest('[data-slot="input-group"]')).toHaveClass(
      "wrapper-test-class",
    );
    await expect(button).toHaveClass("icon-test-class");
    await expect(button).toHaveAttribute("type", "button");
  },
};
