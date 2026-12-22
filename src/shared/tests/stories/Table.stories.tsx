import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps, ReactNode } from "react";
import { expect, within } from "storybook/test";

import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "../../ui/table";

function TableSurface({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-app-bg p-10 text-fg">{children}</div>;
}

type TableStoryArgs = ComponentProps<typeof Table> & {
  caption: string;
  titleHeader: string;
  artistHeader: string;
  firstTitle: string;
  firstArtist: string;
  secondTitle: string;
  secondArtist: string;
  showFooter: boolean;
};

const meta = {
  title: "Shared/UI/Table",
  component: Table,
  tags: ["autodocs"],
  args: {
    caption: "Список треков",
    titleHeader: "Название",
    artistHeader: "Исполнитель",
    firstTitle: "Рассвет",
    firstArtist: "Music Lab",
    secondTitle: "Ночной город",
    secondArtist: "Music Lab",
    showFooter: true,
  },
  argTypes: {
    caption: {
      control: "text",
      description: "Подпись таблицы через TableCaption.",
    },
    titleHeader: {
      control: "text",
      description: "Заголовок колонки с названием трека.",
    },
    artistHeader: {
      control: "text",
      description: "Заголовок колонки с исполнителем.",
    },
    firstTitle: {
      control: "text",
      description: "Название трека в первой строке.",
    },
    firstArtist: {
      control: "text",
      description: "Исполнитель в первой строке.",
    },
    secondTitle: {
      control: "text",
      description: "Название трека во второй строке.",
    },
    secondArtist: {
      control: "text",
      description: "Исполнитель во второй строке.",
    },
    showFooter: {
      control: "boolean",
      description: "Показывать итоговую строку в TableFooter.",
    },
    children: { control: false, table: { disable: true } },
    ref: { control: false, table: { disable: true } },
    onClick: { control: false, table: { disable: true } },
    onKeyDown: { control: false, table: { disable: true } },
  },
  render: ({
    caption,
    titleHeader,
    artistHeader,
    firstTitle,
    firstArtist,
    secondTitle,
    secondArtist,
    showFooter,
    ...tableProps
  }) => (
    <TableSurface>
      <div className="max-w-3xl">
        <Table {...tableProps}>
          <TableCaption>{caption}</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">{titleHeader}</TableHead>
              <TableHead scope="col">{artistHeader}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>{firstTitle}</TableCell>
              <TableCell>{firstArtist}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell>{secondTitle}</TableCell>
              <TableCell>{secondArtist}</TableCell>
            </TableRow>
          </TableBody>
          {showFooter ? (
            <TableFooter>
              <TableRow>
                <TableCell colSpan={2}>Итого: 2 трека</TableCell>
              </TableRow>
            </TableFooter>
          ) : null}
        </Table>
      </div>
    </TableSurface>
  ),
} satisfies Meta<TableStoryArgs>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const table = canvas.getByRole("table");

    await expect(table.querySelector("caption")).toHaveTextContent(
      args.caption,
    );

    const headers = within(table).getAllByRole("columnheader");
    await expect(headers).toHaveLength(2);
    await expect(headers[0]).toHaveTextContent(args.titleHeader);
    await expect(headers[0]).toHaveAttribute("scope", "col");
    await expect(headers[1]).toHaveTextContent(args.artistHeader);
    await expect(headers[1]).toHaveAttribute("scope", "col");

    await expect(within(table).getByText(args.firstTitle)).toBeVisible();
    await expect(within(table).getByText(args.secondTitle)).toBeVisible();

    if (args.showFooter) {
      await expect(table.querySelector("tfoot")).toBeInTheDocument();
      await expect(within(table).getByText("Итого: 2 трека")).toBeVisible();
    }
  },
};
