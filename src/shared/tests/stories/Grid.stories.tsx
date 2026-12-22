import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { Grid } from "../../ui/grid";

function GridSurface({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-app-bg p-10 text-fg">{children}</div>;
}

const meta = {
  title: "Shared/UI/Grid",
  component: Grid,
  tags: ["autodocs"],
  args: {
    columns: 2,
    gap: 4,
    align: "stretch",
    justify: "start",
    children: null,
  },
  argTypes: {
    className: { control: false },
  },
  render: (args) => (
    <GridSurface>
      <Grid {...args} />
    </GridSurface>
  ),
} satisfies Meta<typeof Grid>;

export default meta;
type Story = StoryObj<typeof meta>;

function Cell({ children }: { children: React.ReactNode }) {
  return <div className="border border-border px-3 py-2">{children}</div>;
}

export const Playground: Story = {
  args: {
    columns: 2,
    gap: 4,
    align: "stretch",
    justify: "start",
    children: (
      <>
        <Cell>Первый</Cell>
        <Cell>Второй</Cell>
        <Cell>Третий</Cell>
        <Cell>Четвёртый</Cell>
      </>
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByText("Первый").closest('[data-slot="grid"]'),
    ).toHaveAttribute("data-slot", "grid");
  },
};

export const Default: Story = {
  args: {
    columns: 2,
    gap: 4,
    children: (
      <>
        <Cell>Первый</Cell>
        <Cell>Второй</Cell>
      </>
    ),
  },
};

export const AllVariants: Story = {
  render: () => (
    <GridSurface>
      <div className="grid gap-10">
        <section className="grid gap-3">
          <h2 className="text-lg font-semibold">2 колонки</h2>
          <Grid columns={2} gap={4}>
            <Cell>Ячейка 1</Cell>
            <Cell>Ячейка 2</Cell>
            <Cell>Ячейка 3</Cell>
            <Cell>Ячейка 4</Cell>
          </Grid>
        </section>

        <section className="grid gap-3">
          <h2 className="text-lg font-semibold">3 колонки</h2>
          <Grid columns={3} gap={2}>
            <Cell>Ячейка 1</Cell>
            <Cell>Ячейка 2</Cell>
            <Cell>Ячейка 3</Cell>
          </Grid>
        </section>

        <section className="grid gap-3">
          <h2 className="text-lg font-semibold">auto (auto-fit, 16rem)</h2>
          <Grid columns="auto" gap={6}>
            <Cell>Ячейка 1</Cell>
            <Cell>Ячейка 2</Cell>
            <Cell>Ячейка 3</Cell>
            <Cell>Ячейка 4</Cell>
          </Grid>
        </section>

        <section className="grid gap-3">
          <h2 className="text-lg font-semibold">Выравнивания</h2>
          <Grid columns={4} gap={3} align="center" justify="between">
            <Cell>align center</Cell>
            <Cell>Х</Cell>
            <Cell>Х</Cell>
            <Cell>justify between</Cell>
          </Grid>
          <Grid columns={3} gap={8} align="start" justify="center">
            <Cell>align start</Cell>
            <Cell>justify center</Cell>
          </Grid>
        </section>
      </div>
    </GridSurface>
  ),
};
