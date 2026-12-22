import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps, ReactNode } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { Button } from "../../ui/button";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  useCarousel,
} from "../../ui/carousel";

const tracks = [
  "Рассвет",
  "Ночной город",
  "Тихий дождь",
  "Первый снег",
  "Летний вечер",
];

function CarouselSurface({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-app-bg p-10 text-fg">{children}</div>;
}

function CarouselNavigation() {
  const { orientation, scrollPrev, scrollNext, canScrollPrev, canScrollNext } =
    useCarousel();

  return (
    <div className="mt-3 flex gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={scrollPrev}
        disabled={!canScrollPrev}
        aria-label="Предыдущий слайд"
      >
        Назад
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={scrollNext}
        disabled={!canScrollNext}
        aria-label="Следующий слайд"
      >
        Вперёд
      </Button>
      <span className="self-center text-xs text-fg-muted">
        {orientation === "vertical"
          ? "Вертикальная лента"
          : "Горизонтальная лента"}
      </span>
    </div>
  );
}

type CarouselStoryArgs = ComponentProps<typeof Carousel> & {
  ariaLabel: string;
  slideCount: number;
};

const meta = {
  title: "Shared/UI/Carousel",
  component: Carousel,
  tags: ["autodocs"],
  args: {
    ariaLabel: "Рекомендуемые альбомы",
    slideCount: 3,
    orientation: "horizontal",
  },
  argTypes: {
    ariaLabel: {
      control: "text",
      description: "Доступное имя области карусели (role=region).",
    },
    slideCount: {
      control: { type: "number", min: 2, max: tracks.length, step: 1 },
      description: "Количество слайдов в ленте.",
    },
    orientation: {
      control: "inline-radio",
      options: ["horizontal", "vertical"],
      description:
        "Ориентация ленты. Для вертикальной высота viewport ограничена.",
    },
    children: { control: false, table: { disable: true } },
    ref: { control: false, table: { disable: true } },
    onKeyDown: { control: false, table: { disable: true } },
    setApi: { control: false, table: { disable: true } },
    opts: { control: false, table: { disable: true } },
    plugins: { control: false, table: { disable: true } },
  },
  render: (args) => {
    const rawCount = Number(args.slideCount);
    const slideCount = Number.isFinite(rawCount)
      ? Math.max(1, Math.min(tracks.length, Math.trunc(rawCount)))
      : 3;

    return (
      <CarouselSurface>
        <div className="max-w-[360px]">
          <Carousel
            aria-label={args.ariaLabel}
            orientation={args.orientation}
            className="w-full"
          >
            <CarouselContent
              className={args.orientation === "vertical" ? "h-64" : undefined}
            >
              {Array.from({ length: slideCount }, (_, index) => (
                <CarouselItem
                  key={index}
                  aria-label={`Слайд ${index + 1} из ${slideCount}`}
                >
                  <div className="rounded-lg border bg-card p-6">
                    <p className="font-medium">
                      {tracks[index] ?? `Трек ${index + 1}`}
                    </p>
                    <p className="text-sm text-muted-foreground">Music Lab</p>
                  </div>
                </CarouselItem>
              ))}
            </CarouselContent>
            {slideCount > 1 ? <CarouselNavigation /> : null}
          </Carousel>
        </div>
      </CarouselSurface>
    );
  },
} satisfies Meta<CarouselStoryArgs>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ args, canvasElement }) => {
    const rawCount = Number(args.slideCount);
    const slideCount = Number.isFinite(rawCount)
      ? Math.max(1, Math.min(tracks.length, Math.trunc(rawCount)))
      : 3;
    const canvas = within(canvasElement);
    const region = canvas.getByRole("region", { name: args.ariaLabel });

    await expect(region).toHaveAttribute("aria-roledescription", "carousel");
    await expect(
      within(region).getByRole("group", {
        name: `Слайд 1 из ${slideCount}`,
      }),
    ).toBeVisible();

    if (slideCount < 2) {
      return;
    }

    const previous = within(region).getByRole("button", {
      name: "Предыдущий слайд",
    });
    const next = within(region).getByRole("button", {
      name: "Следующий слайд",
    });

    await waitFor(() => {
      expect(next).toBeEnabled();
    });
    await expect(previous).toBeDisabled();

    await userEvent.click(next);
    await waitFor(() => {
      expect(previous).toBeEnabled();
    });
  },
};
