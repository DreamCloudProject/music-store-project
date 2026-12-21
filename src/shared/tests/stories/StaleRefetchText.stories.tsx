import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { StaleRefetchText } from "../../ui/stale-refetch-text";

type StaleRefetchStoryArgs = React.ComponentProps<typeof StaleRefetchText> & {
  text: string;
};

function StaleRefetchSurface({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background p-8 text-foreground">
      {children}
    </div>
  );
}

const meta = {
  title: "Shared/UI/StaleRefetchText",
  component: StaleRefetchText,
  tags: ["autodocs"],
  args: {
    active: true,
    as: "span",
    text: "Ранее загруженные треки",
  },
  argTypes: {
    active: {
      control: "boolean",
      description: "Показывает подсветку фонового обновления",
    },
    as: {
      control: "inline-radio",
      options: ["span", "p"],
    },
    text: {
      control: "text",
    },
  },
  render: ({ text, ...args }) => (
    <StaleRefetchSurface>
      <div className="grid max-w-[640px] gap-4 sm:grid-cols-2">
        <div className="rounded-md border border-border bg-background p-4 text-foreground">
          <p className="mb-2 text-xs text-muted-foreground">Светлая тема</p>
          <StaleRefetchText {...args}>{text}</StaleRefetchText>
        </div>
        <div className="dark rounded-md border border-border bg-background p-4 text-foreground">
          <p className="mb-2 text-xs text-muted-foreground">Тёмная тема</p>
          <StaleRefetchText {...args}>{text}</StaleRefetchText>
        </div>
      </div>
    </StaleRefetchSurface>
  ),
} satisfies Meta<StaleRefetchStoryArgs>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const texts = canvas.getAllByText(args.text);
    const tagName = (args.as ?? "span").toUpperCase();

    await expect(texts).toHaveLength(2);
    for (const text of texts) {
      await expect(text).toHaveAttribute("data-slot", "stale-refetch-text");
      await expect(text).toHaveAttribute("data-stale-refetch");
      await expect(text.tagName).toBe(tagName);
    }
  },
};

export const InactiveParagraph: Story = {
  args: {
    active: false,
    as: "p",
    text: "Треки загружены из кеша",
  },
};
