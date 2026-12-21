import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { Badge } from "../../ui/badge";

function BadgeSurface({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-app-bg p-10 text-fg">{children}</div>;
}

const meta = {
  title: "Shared/UI/Badge",
  component: Badge,
  tags: ["autodocs"],
  args: {
    children: "3",
    variant: "default",
  },
  argTypes: {
    variant: {
      control: "select",
      options: ["default", "secondary", "destructive", "outline"],
      description: "Визуальный вариант из `badgeVariants`.",
    },
    children: {
      control: "text",
      description: "Короткая метка: число, статус или слово.",
    },
    className: { control: false },
  },
  render: (args) => (
    <BadgeSurface>
      <Badge {...args} />
    </BadgeSurface>
  ),
} satisfies Meta<typeof Badge>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(String(args.children))).toHaveAttribute(
      "data-slot",
      "badge",
    );
  },
};

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("3")).toHaveAttribute("data-slot", "badge");
  },
};

export const AllVariants: Story = {
  render: () => (
    <BadgeSurface>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="default">Default</Badge>
        <Badge variant="secondary">Secondary</Badge>
        <Badge variant="destructive">Destructive</Badge>
        <Badge variant="outline">Outline</Badge>
      </div>
    </BadgeSurface>
  ),
};
