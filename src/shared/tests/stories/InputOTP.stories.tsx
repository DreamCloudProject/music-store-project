import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { InputOTP, InputOTPGroup, InputOTPSlot } from "../../ui/input-otp";

type InputOTPWithChildren = Extract<
  React.ComponentProps<typeof InputOTP>,
  { children: React.ReactNode }
>;

function InputOTPSurface({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background p-8 text-foreground">
      {children}
    </div>
  );
}

const meta = {
  title: "Shared/UI/InputOTP",
  component: InputOTP,
  tags: ["autodocs"],
  args: {
    children: null,
    id: "otp-playground",
    maxLength: 6,
    defaultValue: "1234",
    inputMode: "numeric",
    autoComplete: "one-time-code",
  },
  argTypes: {
    children: {
      table: { disable: true },
    },
    maxLength: {
      control: { type: "number", min: 1, max: 12, step: 1 },
      description: "Длина кода и количество ячеек",
    },
    defaultValue: {
      control: "text",
    },
  },
  render: (args) => {
    const inputId = args.id?.trim() ? args.id.trim() : "otp-playground";
    const maxLength = Math.max(1, Math.trunc(args.maxLength ?? 6));
    const rawDefaultValue = args.defaultValue;
    const textValue =
      typeof rawDefaultValue === "string"
        ? rawDefaultValue
        : rawDefaultValue == null
          ? ""
          : String(rawDefaultValue);
    const defaultValue = textValue.slice(0, maxLength);

    return (
      <InputOTPSurface>
        <div className="max-w-[360px] space-y-2">
          <label htmlFor={inputId} className="text-sm font-medium">
            Код подтверждения
          </label>
          <InputOTP
            {...args}
            key={`${inputId}:${maxLength}:${defaultValue}`}
            id={inputId}
            maxLength={maxLength}
            defaultValue={defaultValue}
          >
            <InputOTPGroup>
              {Array.from({ length: maxLength }, (_, index) => (
                <InputOTPSlot key={index} index={index} />
              ))}
            </InputOTPGroup>
          </InputOTP>
        </div>
      </InputOTPSurface>
    );
  },
} satisfies Meta<InputOTPWithChildren>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const maxLength = Math.max(1, Math.trunc(args.maxLength ?? 6));
    const input = canvas.getByLabelText("Код подтверждения");

    await expect(input).toBeVisible();
    await expect(
      canvasElement.querySelectorAll('[data-slot="input-otp-slot"]'),
    ).toHaveLength(maxLength);
  },
};
