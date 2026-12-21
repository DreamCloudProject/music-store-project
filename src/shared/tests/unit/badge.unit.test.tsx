import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Badge } from "../../ui/badge";

describe("Badge", () => {
  it("рендерит метку с оформлением по умолчанию и переданным className", () => {
    render(<Badge className="custom-badge">Статус</Badge>);

    const badge = screen.getByText("Статус");

    expect(badge).toHaveAttribute("data-slot", "badge");
    expect(badge).toHaveClass("bg-primary", "custom-badge");
  });

  it.each([
    ["default", "bg-primary"],
    ["secondary", "bg-secondary"],
    ["destructive", "bg-destructive"],
    ["outline", "text-foreground"],
  ] as const)("применяет вариант %s", (variant, className) => {
    render(<Badge variant={variant}>Статус</Badge>);

    expect(screen.getByText("Статус")).toHaveClass(className);
  });
});
