import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { ScrollArea } from "../../ui/scroll-area";

type ScrollAreaStoryArgs = React.ComponentProps<typeof ScrollArea> & {
  items: number;
};

function ScrollAreaSurface({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background p-8 text-foreground">
      {children}
    </div>
  );
}

const meta = {
  title: "Shared/UI/ScrollArea",
  component: ScrollArea,
  tags: ["autodocs"],
  args: {
    items: 16,
    type: "auto",
    scrollbarOrientation: "vertical",
    className: "h-40 w-full max-w-[360px] rounded-md border border-border",
  },
  argTypes: {
    items: {
      control: { type: "range", min: 10, max: 40, step: 1 },
      description: "Количество элементов в списке",
    },
    scrollbarOrientation: {
      control: "inline-radio",
      options: ["vertical", "horizontal"],
    },
    type: {
      control: "select",
      options: ["auto", "always", "scroll", "hover"],
    },
  },
  render: ({ items, scrollbarOrientation = "vertical", ...args }) => {
    const count = Math.max(10, Math.min(40, Math.trunc(items)));
    const albums = Array.from({ length: count }, (_, index) => ({
      id: `album-${index + 1}`,
      label: `Альбом ${index + 1}`,
    }));

    return (
      <ScrollAreaSurface>
        <section aria-label="Список альбомов">
          <ScrollArea {...args} scrollbarOrientation={scrollbarOrientation}>
            {scrollbarOrientation === "horizontal" ? (
              <ul className="flex w-max gap-3 p-3">
                {albums.map((album) => (
                  <li key={album.id}>
                    <a
                      href={`#${album.id}`}
                      className="block whitespace-nowrap rounded border border-border px-3 py-2"
                    >
                      {album.label}
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <ul className="space-y-2 p-3">
                {albums.map((album) => (
                  <li key={album.id}>
                    <a
                      href={`#${album.id}`}
                      className="block rounded px-2 py-1 hover:bg-muted"
                    >
                      {album.label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </ScrollArea>
        </section>
      </ScrollAreaSurface>
    );
  },
} satisfies Meta<ScrollAreaStoryArgs>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const count = Math.max(10, Math.min(40, Math.trunc(args.items)));
    const links = canvas.getAllByRole("link");

    await expect(
      canvas.getByRole("region", { name: "Список альбомов" }),
    ).toBeVisible();
    await expect(links).toHaveLength(count);
    links[0].focus();
    await expect(links[0]).toHaveFocus();
  },
};

export const Horizontal: Story = {
  args: {
    scrollbarOrientation: "horizontal",
    items: 12,
    className: "h-24 w-full max-w-[360px] rounded-md border border-border",
  },
};
