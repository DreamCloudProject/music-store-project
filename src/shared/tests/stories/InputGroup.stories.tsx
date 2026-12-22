import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";

import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "../../ui/input-group";

type InputGroupStoryArgs = React.ComponentProps<typeof InputGroup> & {
  label: string;
  addon: string;
  placeholder: string;
};

function InputGroupSurface({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background p-8 text-foreground">
      {children}
    </div>
  );
}

const meta = {
  title: "Shared/UI/InputGroup",
  component: InputGroup,
  tags: ["autodocs"],
  args: {
    label: "Стоимость",
    addon: "руб.",
    placeholder: "1990",
  },
  argTypes: {
    label: {
      control: "text",
      description: "Текст связанного label",
    },
    addon: {
      control: "text",
      description: "Текст аддона справа",
    },
    placeholder: {
      control: "text",
    },
  },
  render: ({ label, addon, placeholder, ...args }) => (
    <InputGroupSurface>
      <div className="max-w-[360px] space-y-2">
        <label htmlFor="input-group-price" className="text-sm font-medium">
          {label}
        </label>
        <InputGroup {...args}>
          <InputGroupInput
            id="input-group-price"
            type="number"
            inputMode="numeric"
            placeholder={placeholder}
            className="pr-14"
          />
          <InputGroupAddon
            align="inline-end"
            className="pr-3 text-sm text-muted-foreground"
            aria-hidden="true"
          >
            {addon}
          </InputGroupAddon>
        </InputGroup>
      </div>
    </InputGroupSurface>
  ),
} satisfies Meta<InputGroupStoryArgs>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole("spinbutton", { name: args.label });

    await expect(input).toHaveAttribute("id", "input-group-price");
    await userEvent.type(input, "1990");
    await expect(input).toHaveValue(1990);
  },
};
