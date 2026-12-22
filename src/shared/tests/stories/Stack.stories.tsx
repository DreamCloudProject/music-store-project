import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { Stack } from "../../ui/stack";

function StackSurface({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-app-bg p-10 text-fg">{children}</div>;
}

const meta = {
  title: "Shared/UI/Stack",
  component: Stack,
  tags: ["autodocs"],
  args: {
    children: "Контент стека",
  },
  argTypes: {
    className: {
      control: false,
    },
    as: {
      control: "text",
    },
  },
  render: (args) => (
    <StackSurface>
      <Stack {...args} />
    </StackSurface>
  ),
} satisfies Meta<typeof Stack>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  args: {
    children: "Первый",
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByText("Первый").closest('[data-slot="stack"]'),
    ).toHaveAttribute("data-slot", "stack");
  },
};

export const Default: Story = {};

export const AllVariants: Story = {
  render: () => (
    <StackSurface>
      <div className="space-y-6">
        <div>
          <p className="mb-2 text-xs text-muted">
            direction: vertical (по умолчанию)
          </p>
          <Stack className="border border-border">
            <span className="border border-border px-3 py-2">Первый</span>
            <span className="border border-border px-3 py-2">Второй</span>
            <span className="border border-border px-3 py-2">Третий</span>
          </Stack>
        </div>

        <div>
          <p className="mb-2 text-xs text-muted">direction: horizontal</p>
          <Stack direction="horizontal" className="border border-border">
            <span className="border border-border px-3 py-2">Первый</span>
            <span className="border border-border px-3 py-2">Второй</span>
            <span className="border border-border px-3 py-2">Третий</span>
          </Stack>
        </div>

        <div>
          <p className="mb-2 text-xs text-muted">gap: 0 / 2 / 8</p>
          <Stack gap={0} className="border border-border">
            <span className="border border-border px-3 py-2">Первый</span>
            <span className="border border-border px-3 py-2">Второй</span>
          </Stack>
          <Stack gap={2} className="mt-2 border border-border">
            <span className="border border-border px-3 py-2">Первый</span>
            <span className="border border-border px-3 py-2">Второй</span>
          </Stack>
          <Stack gap={8} className="mt-2 border border-border">
            <span className="border border-border px-3 py-2">Первый</span>
            <span className="border border-border px-3 py-2">Второй</span>
          </Stack>
        </div>

        <div>
          <p className="mb-2 text-xs text-muted">
            align: start / center / end / baseline
          </p>
          <Stack align="start" className="border border-border">
            <span className="border border-border px-3 py-2">Короткий</span>
            <span className="border border-border px-3 py-6">
              Более длинный элемент
            </span>
          </Stack>
          <Stack align="center" className="mt-2 border border-border">
            <span className="border border-border px-3 py-2">Короткий</span>
            <span className="border border-border px-3 py-6">
              Более длинный элемент
            </span>
          </Stack>
          <Stack align="end" className="mt-2 border border-border">
            <span className="border border-border px-3 py-2">Короткий</span>
            <span className="border border-border px-3 py-6">
              Более длинный элемент
            </span>
          </Stack>
          <Stack align="baseline" className="mt-2 border border-border">
            <span className="border border-border px-3 py-2">Короткий</span>
            <span className="border border-border px-3 py-6">
              Более длинный элемент
            </span>
          </Stack>
        </div>

        <div>
          <p className="mb-2 text-xs text-muted">
            justify: between / center / evenly
          </p>
          <Stack justify="between" className="border border-border">
            <span className="border border-border px-3 py-2">Первый</span>
            <span className="border border-border px-3 py-2">Второй</span>
          </Stack>
          <Stack justify="center" className="mt-2 border border-border">
            <span className="border border-border px-3 py-2">Первый</span>
            <span className="border border-border px-3 py-2">Второй</span>
          </Stack>
          <Stack justify="evenly" className="mt-2 border border-border">
            <span className="border border-border px-3 py-2">Первый</span>
            <span className="border border-border px-3 py-2">Второй</span>
          </Stack>
        </div>
      </div>
    </StackSurface>
  ),
};
