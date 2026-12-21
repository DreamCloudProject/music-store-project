import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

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

describe("Table", () => {
  it("сохраняет семантику, слоты, нативные пропсы и ref", async () => {
    const ref = createRef<HTMLTableElement>();
    const cellRef = createRef<HTMLTableCellElement>();
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(
      <Table ref={ref} className="custom-table">
        <TableCaption>Треки</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">Название</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow data-state="selected" onClick={onClick}>
            <TableCell ref={cellRef} colSpan={2} className="custom-cell">
              Песня
            </TableCell>
          </TableRow>
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell>Итого</TableCell>
          </TableRow>
        </TableFooter>
      </Table>,
    );

    const table = screen.getByRole("table", { name: "Треки" });
    expect(ref.current).toBe(table);
    expect(table).toHaveClass("custom-table");
    for (const slot of [
      "table",
      "table-header",
      "table-body",
      "table-footer",
      "table-row",
      "table-head",
      "table-cell",
      "table-caption",
    ]) {
      expect(
        table.closest(`[data-slot="${slot}"]`) ??
          table.querySelector(`[data-slot="${slot}"]`),
      ).not.toBeNull();
    }
    expect(screen.getByRole("columnheader")).toHaveAttribute("scope", "col");
    const cell = screen.getByRole("cell", { name: "Песня" });
    expect(cellRef.current).toBe(cell);
    expect(cell).toHaveAttribute("colspan", "2");
    expect(cell).toHaveClass("custom-cell");
    expect(cell.parentElement).toHaveAttribute("data-state", "selected");
    await user.click(cell);
    expect(onClick).toHaveBeenCalledOnce();
  });
});
