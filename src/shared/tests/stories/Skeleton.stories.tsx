import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { Skeleton } from "../../ui/skeleton";

type SkeletonStoryArgs = React.ComponentProps<typeof Skeleton> & {
  rows: number;
};

function SkeletonSurface({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background p-8 text-foreground">
      {children}
    </div>
  );
}

const meta = {
  title: "Shared/UI/Skeleton",
  component: Skeleton,
  tags: ["autodocs"],
  args: {
    className: "h-4 w-full",
    rows: 3,
  },
  argTypes: {
    rows: {
      control: { type: "range", min: 1, max: 6, step: 1 },
      description: "Количество строк-заглушек",
    },
  },
  render: ({ rows, className, ...args }) => {
    const count = Math.max(1, Math.min(6, Math.trunc(rows)));

    return (
      <SkeletonSurface>
        <div role="status" className="max-w-[360px] space-y-2">
          <span className="sr-only">Загружаем альбомы</span>
          <div aria-hidden="true" className="space-y-2">
            {Array.from({ length: count }, (_, index) => (
              <Skeleton key={index} {...args} className={className} />
            ))}
          </div>
        </div>
      </SkeletonSurface>
    );
  },
} satisfies Meta<SkeletonStoryArgs>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const count = Math.max(1, Math.min(6, Math.trunc(args.rows)));

    await expect(canvas.getByRole("status")).toHaveTextContent(
      "Загружаем альбомы",
    );
    await expect(
      canvasElement.querySelectorAll('[data-slot="skeleton"]'),
    ).toHaveLength(count);
  },
};
