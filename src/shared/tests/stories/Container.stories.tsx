import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { Container } from "../../ui/container";

function ContainerSurface({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-app-bg p-10 text-fg">{children}</div>;
}

const meta = {
  title: "Shared/UI/Container",
  component: Container,
  tags: ["autodocs"],
  args: {
    children: "Контент контейнера",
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
    <ContainerSurface>
      <Container {...args} />
    </ContainerSurface>
  ),
} satisfies Meta<typeof Container>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  args: {
    children: "Первый",
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const text = canvas.getByText("Первый");

    expect(text.closest('[data-slot="container"]')).toHaveAttribute(
      "data-slot",
      "container",
    );
  },
};

export const Default: Story = {};

export const AllVariants: Story = {
  render: () => (
    <ContainerSurface>
      <div className="space-y-4">
        <div>
          <p className="mb-1 text-xs text-muted">sm</p>
          <Container size="sm" className="border border-border">
            Ширина max-w-sm
          </Container>
        </div>
        <div>
          <p className="mb-1 text-xs text-muted">md</p>
          <Container size="md" className="border border-border">
            Ширина max-w-md
          </Container>
        </div>
        <div>
          <p className="mb-1 text-xs text-muted">lg</p>
          <Container size="lg" className="border border-border">
            Ширина max-w-lg
          </Container>
        </div>
        <div>
          <p className="mb-1 text-xs text-muted">xl</p>
          <Container size="xl" className="border border-border">
            Ширина max-w-xl
          </Container>
        </div>
        <div>
          <p className="mb-1 text-xs text-muted">full</p>
          <Container size="full" className="border border-border">
            Ширина max-w-none
          </Container>
        </div>
      </div>
    </ContainerSurface>
  ),
};
