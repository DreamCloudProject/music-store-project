import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { Slider } from "../../ui/slider";

type SliderStoryArgs = Omit<
  React.ComponentProps<typeof Slider>,
  "defaultValue" | "value"
> & {
  initialValue: number;
};

function SliderSurface({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background p-8 text-foreground">
      {children}
    </div>
  );
}

function finiteNumber(value: number | undefined, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

const meta = {
  title: "Shared/UI/Slider",
  component: Slider,
  tags: ["autodocs"],
  args: {
    initialValue: 40,
    min: 0,
    max: 100,
    step: 1,
    orientation: "horizontal",
    "aria-label": "Громкость",
  },
  argTypes: {
    initialValue: {
      control: { type: "number", min: 0, max: 100, step: 1 },
      description: "Начальное значение; смена пересоздаёт ползунок",
    },
    orientation: {
      control: "inline-radio",
      options: ["horizontal", "vertical"],
    },
  },
  render: ({
    initialValue,
    min: rawMin,
    max: rawMax,
    step: rawStep,
    orientation = "horizontal",
    ...args
  }) => {
    const min = finiteNumber(rawMin, 0);
    const max = Math.max(min, finiteNumber(rawMax, 100));
    const positiveStep = finiteNumber(rawStep, 1);
    const step = positiveStep > 0 ? positiveStep : 1;
    const value = Math.min(Math.max(finiteNumber(initialValue, min), min), max);

    const slider = (
      <Slider
        key={`${min}:${max}:${step}:${value}`}
        {...args}
        orientation={orientation}
        min={min}
        max={max}
        step={step}
        defaultValue={[value]}
      />
    );

    return (
      <SliderSurface>
        {orientation === "vertical" ? (
          <div className="flex h-64 w-16 items-center justify-center rounded-md border border-border p-3">
            {slider}
          </div>
        ) : (
          <div className="max-w-[360px]">{slider}</div>
        )}
      </SliderSurface>
    );
  },
} satisfies Meta<SliderStoryArgs>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ canvasElement }) => {
    const sliders = within(canvasElement).getAllByRole("slider");

    await expect(sliders).toHaveLength(1);
    await expect(sliders[0]).toHaveAttribute("aria-label", "Громкость");
    sliders[0].focus();
    await expect(sliders[0]).toHaveFocus();
  },
};

export const Vertical: Story = {
  args: {
    orientation: "vertical",
    initialValue: 65,
  },
};
