import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { componentTokens, coreTokens, semanticTokens } from "../../config";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Slider } from "../../ui/slider";

function DesignTokens({ theme = "light" }: { theme?: "light" | "dark" }) {
  return (
    <main className={theme === "dark" ? "dark" : ""}>
      <div className="min-h-screen bg-app-bg p-6 text-fg sm:p-10">
        <h1 className="text-3xl font-semibold">Токены дизайна</h1>
        <p className="mt-4 max-w-3xl">
          Источник: src/shared/config/tokens.json. Меняйте core, semantic или
          component, затем запускайте npm run tokens:build. Команда tokens:check
          проверяет актуальность файлов без записи.
        </p>
        <h2 className="mt-8 text-xl font-semibold">Базовая палитра</h2>
        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {Object.entries({
            white: coreTokens.color.white,
            black: coreTokens.color.black,
            ...Object.fromEntries(
              Object.entries(coreTokens.color.neutral).map(([key, value]) => [
                `neutral.${key}`,
                value,
              ]),
            ),
            ...Object.fromEntries(
              Object.entries(coreTokens.color.purple).map(([key, value]) => [
                `purple.${key}`,
                value,
              ]),
            ),
          }).map(([name, color]) => (
            <div
              key={name}
              className="rounded-md border border-border-muted p-3"
            >
              <div
                aria-hidden="true"
                className="mb-2 h-12 rounded-sm border border-border-muted"
                style={{ backgroundColor: color }}
              />
              <dt className="break-words font-medium">{name}</dt>
              <dd className="text-sm">{color}</dd>
            </div>
          ))}
        </dl>
        <h2 className="mt-8 text-xl font-semibold">Семантика: {theme}</h2>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(semanticTokens[theme]).map(([name, color]) => (
            <div key={name} className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="size-8 shrink-0 rounded-sm border border-border-muted"
                style={{ backgroundColor: color }}
              />
              <div>
                <dt className="font-medium">{name}</dt>
                <dd className="text-sm">{color}</dd>
              </div>
            </div>
          ))}
        </dl>
        <h2 className="mt-8 text-xl font-semibold">Геометрия компонентов</h2>
        <div aria-hidden="true" className="fixed top-0 -left-[9999px] block">
          <span
            data-testid="token-radio-size"
            className="block size-(--dropdown-menu-radio-size)"
          />
          <span
            data-testid="token-radio-indicator-size"
            className="block size-(--dropdown-menu-radio-indicator-size)"
          />
          <span
            data-testid="token-sheet-overlay"
            className="block size-4 bg-[var(--sheet-overlay)]"
          />
        </div>
        <div className="mt-4 grid max-w-xl gap-6">
          <Button variant="auth">Пример auth-кнопки</Button>
          <Input aria-label="Пример поля" placeholder="Пример поля" />
          <Slider aria-label="Пример слайдера" defaultValue={[50]} />
          <pre className="overflow-auto rounded-md bg-surface-muted p-4 text-sm">
            {JSON.stringify(
              {
                radius: componentTokens.authControl.radius,
                paddingY: componentTokens.authControl.paddingY,
                slider: componentTokens.slider,
              },
              null,
              2,
            )}
          </pre>
        </div>
        <p className="mt-6 max-w-3xl">
          CSS и TypeScript сохраняют три уровня токенов. Swift и Android XML
          сейчас экспортируют только базовую палитру; web-выражения var()/calc()
          не являются native-размерами.
        </p>
      </div>
    </main>
  );
}

const meta = {
  title: "Shared/Foundations/DesignTokens",
  component: DesignTokens,
  tags: ["autodocs"],
  args: { theme: "light" },
  argTypes: { theme: { control: "inline-radio", options: ["light", "dark"] } },
  parameters: {
    docs: {
      description: {
        component:
          "Три уровня: core → semantic → component. JSON является источником, CSS/TypeScript и native-палитры генерируются Style Dictionary.",
      },
    },
  },
} satisfies Meta<typeof DesignTokens>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Playground: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const button = canvas.getByRole("button", { name: "Пример auth-кнопки" });
    await expect(getComputedStyle(button).fontSize).toBe("18px");
    await expect(getComputedStyle(button).paddingTop).toBe("14px");
    await expect(getComputedStyle(button).borderRadius).toBe("6px");
    await expect(
      canvas.getByRole("textbox", { name: "Пример поля" }),
    ).toHaveStyle({ "font-size": "18px" });
    const slider = canvas
      .getByRole("slider", { name: "Пример слайдера" })
      .closest('[data-slot="slider"]');
    if (!slider) throw new Error("Не найден контейнер Slider");
    await expect(slider).toHaveStyle({ height: "36px" });
    await expect(
      slider.querySelector('[data-slot="slider-track"]'),
    ).toHaveStyle({ height: "2px" });

    const probe = (testId: string) => {
      const element = canvasElement.querySelector(`[data-testid="${testId}"]`);
      if (!element) throw new Error(`Не найден токен-пробник ${testId}`);
      return element;
    };
    await expect(getComputedStyle(probe("token-radio-size")).width).toBe(
      "19px",
    );
    await expect(
      getComputedStyle(probe("token-radio-indicator-size")).width,
    ).toBe("11px");
    await expect(
      getComputedStyle(probe("token-sheet-overlay")).backgroundColor,
    ).toBe("rgba(0, 0, 0, 0.5)");
  },
};
export const Dark: Story = { args: { theme: "dark" }, play: Playground.play };
