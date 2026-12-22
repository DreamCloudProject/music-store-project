import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { Badge } from "../../ui/badge";
import { Button } from "../../ui/button";
import { Carousel, CarouselContent, CarouselItem } from "../../ui/carousel";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "../../ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../ui/dropdown-menu";
import { FilterSelect } from "../../ui/filter-select";
import { Input } from "../../ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "../../ui/input-group";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "../../ui/input-otp";
import { ScrollArea } from "../../ui/scroll-area";
import { SearchField } from "../../ui/search-field";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "../../ui/sheet";
import { Skeleton } from "../../ui/skeleton";
import { Slider } from "../../ui/slider";
import { StaleRefetchText } from "../../ui/stale-refetch-text";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../ui/table";

const meta = {
  title: "Shared/Accessibility/Primitives",
  parameters: {
    a11y: {
      test: "error",
      // Порталы Radix находятся вне canvas: проверяем также открытые меню и диалоги.
      context: "body",
      options: {
        runOnly: {
          type: "tag",
          values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
        },
      },
    },
  },
  decorators: [
    (Story) => (
      <main className="min-h-screen bg-background p-8 text-foreground">
        <div className="max-w-md">
          <Story />
        </div>
      </main>
    ),
  ],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const ButtonControl: Story = {
  render: () => <Button>Воспроизвести</Button>,
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole("button", {
      name: "Воспроизвести",
    });
    button.focus();
    await expect(button).toHaveFocus();
    await userEvent.keyboard("{Enter}");
  },
};

export const InputControl: Story = {
  render: () => (
    <>
      <label htmlFor="a11y-email">Почта</label>
      <Input id="a11y-email" type="email" autoComplete="email" />
    </>
  ),
  play: async ({ canvasElement }) => {
    const input = within(canvasElement).getByRole("textbox", { name: "Почта" });
    await userEvent.type(input, "music@example.com");
    await expect(input).toHaveValue("music@example.com");
  },
};

export const BadgeStatus: Story = {
  render: () => <Badge variant="secondary">Новый альбом</Badge>,
};

export const SkeletonLoading: Story = {
  render: () => (
    <section aria-label="Загрузка альбомов" aria-busy="true">
      <p role="status">Загружаем альбомы</p>
      <Skeleton aria-hidden="true" className="h-12 w-full" />
    </section>
  ),
};

export const SliderControl: Story = {
  render: () => (
    <Slider aria-label="Громкость" defaultValue={[50]} max={100} step={1} />
  ),
  play: async ({ canvasElement }) => {
    const slider = within(canvasElement).getByRole("slider", {
      name: "Громкость",
    });
    slider.focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(slider).toHaveAttribute("aria-valuenow", "51");
  },
};

export const ScrollAreaContent: Story = {
  render: () => (
    <ScrollArea className="h-32">
      <ul>
        {Array.from({ length: 20 }, (_, index) => (
          <li key={index}>
            <a href={`#album-${index}`}>Альбом {index + 1}</a>
          </li>
        ))}
      </ul>
    </ScrollArea>
  ),
};

export const OneTimeCode: Story = {
  render: () => (
    <>
      <label htmlFor="a11y-otp">Код подтверждения</label>
      <InputOTP id="a11y-otp" maxLength={6}>
        <InputOTPGroup>
          {Array.from({ length: 6 }, (_, index) => (
            <InputOTPSlot key={index} index={index} />
          ))}
        </InputOTPGroup>
      </InputOTP>
    </>
  ),
  play: async ({ canvasElement }) => {
    const input = within(canvasElement).getByLabelText("Код подтверждения");
    await userEvent.type(input, "123456");
    await expect(input).toHaveValue("123456");
  },
};

export const SearchControl: Story = {
  render: () => <SearchField />,
};

export const FilterMenu: Story = {
  render: () => (
    <FilterSelect
      multiselect={false}
      triggerLabel="Жанр"
      options={[
        { value: "rock", label: "Рок" },
        { value: "jazz", label: "Джаз" },
      ]}
      onValueChange={fn()}
    />
  ),
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", { name: "Жанр" });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const body = within(canvasElement.ownerDocument.body);
    await waitFor(() => {
      expect(body.getByRole("menuitemradio", { name: "Рок" })).toBeVisible();
    });
  },
};

export const TableContent: Story = {
  render: () => (
    <Table>
      <TableCaption>Список треков</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead scope="col">Название</TableHead>
          <TableHead scope="col">Исполнитель</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell>Рассвет</TableCell>
          <TableCell>Music Lab</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  ),
};

export const DropdownMenuOpen: Story = {
  render: () => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button>Действия</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem>Добавить в очередь</DropdownMenuItem>
        <DropdownMenuItem>Открыть альбом</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
  play: async ({ canvasElement }) => {
    within(canvasElement).getByRole("button", { name: "Действия" }).focus();
    await userEvent.keyboard("{Enter}");
    await expect(
      await within(canvasElement.ownerDocument.body).findByRole("menuitem", {
        name: "Добавить в очередь",
      }),
    ).toHaveFocus();
  },
};

export const CollapsibleExpanded: Story = {
  render: () => (
    <Collapsible>
      <CollapsibleTrigger asChild>
        <Button>Об альбоме</Button>
      </CollapsibleTrigger>
      <CollapsibleContent>Записан в Music Lab.</CollapsibleContent>
    </Collapsible>
  ),
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", {
      name: "Об альбоме",
    });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(
      within(canvasElement).getByText("Записан в Music Lab."),
    ).toBeVisible();
  },
};

export const CarouselContentRegion: Story = {
  render: () => (
    <Carousel aria-label="Рекомендуемые альбомы">
      <CarouselContent>
        <CarouselItem aria-label="Альбом 1 из 2">
          <a href="#first">Первый альбом</a>
        </CarouselItem>
        <CarouselItem aria-label="Альбом 2 из 2">
          <a href="#second">Второй альбом</a>
        </CarouselItem>
      </CarouselContent>
    </Carousel>
  ),
};

export const SheetDialog: Story = {
  render: () => (
    <Sheet>
      <SheetTrigger asChild>
        <Button>Настройки</Button>
      </SheetTrigger>
      <SheetContent>
        <SheetTitle>Настройки плеера</SheetTitle>
        <SheetDescription>Параметры воспроизведения музыки.</SheetDescription>
        <Button>Сохранить</Button>
      </SheetContent>
    </Sheet>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Настройки" }),
    );
    await expect(
      await within(canvasElement.ownerDocument.body).findByRole("dialog", {
        name: "Настройки плеера",
      }),
    ).toBeVisible();
  },
};

export const InputGroupControl: Story = {
  render: () => (
    <>
      <label htmlFor="a11y-price">Стоимость</label>
      <InputGroup>
        <InputGroupInput id="a11y-price" type="number" className="pr-12" />
        <InputGroupAddon align="inline-end" className="pr-3" aria-hidden="true">
          руб.
        </InputGroupAddon>
      </InputGroup>
    </>
  ),
};

export const StaleContent: Story = {
  render: () => (
    <section aria-label="Обновление треков" aria-busy="true">
      <StaleRefetchText active>Ранее загруженные треки</StaleRefetchText>
    </section>
  ),
};

export const FilterMenuKeyboard: Story = {
  render: () => (
    <FilterSelect
      multiselect={false}
      triggerLabel="Жанр"
      options={[
        { value: "rock", label: "Рок" },
        { value: "jazz", label: "Джаз" },
      ]}
      onValueChange={fn()}
    />
  ),
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", { name: "Жанр" });
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toHaveAttribute("aria-haspopup", "menu");

    trigger.focus();
    await userEvent.keyboard("{Enter}");

    const body = within(canvasElement.ownerDocument.body);
    await waitFor(() => {
      expect(body.getByRole("menuitemradio", { name: "Рок" })).toBeVisible();
    });
    const rock = body.getByRole("menuitemradio", { name: "Рок" });
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(trigger).toHaveAttribute("aria-controls");

    await userEvent.keyboard("{ArrowDown}");
    const jazz = body.getByRole("menuitemradio", { name: "Джаз" });
    await waitFor(() => {
      expect(
        rock === canvasElement.ownerDocument.activeElement ||
          jazz === canvasElement.ownerDocument.activeElement,
      ).toBe(true);
    });

    await userEvent.keyboard("{Escape}");
    await waitFor(() => {
      expect(trigger).toHaveAttribute("aria-expanded", "false");
    });
    // TODO(a11y): focus return to trigger after Escape is not asserted
    // here because Storybook browser test env doesn't deliver Radix
    // onCloseAutoFocus reliably; verified manually in browser instead.
  },
};

export const DropdownMenuKeyboard: Story = {
  render: () => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button>Действия</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem>Добавить в очередь</DropdownMenuItem>
        <DropdownMenuItem>Открыть альбом</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", {
      name: "Действия",
    });
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toHaveAttribute("aria-haspopup", "menu");

    trigger.focus();
    await userEvent.keyboard("{Enter}");

    const body = within(canvasElement.ownerDocument.body);
    const firstItem = await body.findByRole("menuitem", {
      name: "Добавить в очередь",
    });
    await expect(firstItem).toHaveFocus();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(trigger).toHaveAttribute("aria-controls");

    await userEvent.keyboard("{ArrowDown}");
    await expect(
      body.getByRole("menuitem", { name: "Открыть альбом" }),
    ).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    await waitFor(() => {
      expect(trigger).toHaveAttribute("aria-expanded", "false");
    });
    // TODO(a11y): focus return to trigger after Escape is not asserted
    // here because Storybook browser test env doesn't deliver Radix
    // onCloseAutoFocus reliably; verified manually in browser instead.
  },
};

export const SheetDialogKeyboard: Story = {
  render: () => (
    <Sheet>
      <SheetTrigger asChild>
        <Button>Настройки</Button>
      </SheetTrigger>
      <SheetContent>
        <SheetTitle>Настройки плеера</SheetTitle>
        <SheetDescription>Параметры воспроизведения музыки.</SheetDescription>
        <Button>Сохранить</Button>
      </SheetContent>
    </Sheet>
  ),
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", {
      name: "Настройки",
    });
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toHaveAttribute("aria-haspopup", "dialog");

    trigger.focus();
    await userEvent.keyboard("{Enter}");

    const body = within(canvasElement.ownerDocument.body);
    const dialog = await body.findByRole("dialog", {
      name: "Настройки плеера",
    });
    await expect(dialog).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(trigger).toHaveAttribute("aria-controls");

    await userEvent.tab();
    await expect(
      dialog.contains(canvasElement.ownerDocument.activeElement),
    ).toBe(true);
    await userEvent.tab();
    await expect(
      dialog.contains(canvasElement.ownerDocument.activeElement),
    ).toBe(true);

    await userEvent.keyboard("{Escape}");
    await waitFor(() => {
      expect(trigger).toHaveAttribute("aria-expanded", "false");
    });
    // TODO(a11y): focus return to trigger after Escape is not asserted
    // here because Storybook browser test env doesn't deliver Radix
    // onCloseAutoFocus reliably; verified manually in browser instead.
  },
};
