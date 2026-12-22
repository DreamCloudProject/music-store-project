import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import {
  componentTokens,
  coreTokens,
  designTokens,
  semanticTokens,
} from "../../config";
import { Badge } from "../../ui/badge";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Skeleton } from "../../ui/skeleton";

describe("Design System — Tokens & Primitives", () => {
  it("keeps core, semantic, and component token layers consistent", () => {
    expect(designTokens.core).toBe(coreTokens);
    expect(designTokens.semantic).toBe(semanticTokens);
    expect(designTokens.component).toBe(componentTokens);

    expect(semanticTokens.light.appBg).toBe(coreTokens.color.white);
    expect(semanticTokens.dark.appBg).toBe(coreTokens.color.neutral[950]);
    expect(componentTokens.authControl.border).toBe(
      coreTokens.color.neutral[350],
    );
    expect(componentTokens.authControl.radius).toBe(coreTokens.radius.auth);
  });

  it("renders Button with data-slot, tokenized auth variant, and asChild slot composition", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(
      <div>
        <Button variant="auth" onClick={onClick}>
          Войти
        </Button>
        <Button asChild variant="outline">
          <a href="/catalog">Каталог</a>
        </Button>
      </div>,
    );

    const authBtn = screen.getByRole("button", { name: "Войти" });
    expect(authBtn).toHaveAttribute("data-slot", "button");
    expect(authBtn).toHaveClass("rounded-auth", "bg-auth");

    await user.click(authBtn);
    expect(onClick).toHaveBeenCalledOnce();

    const linkBtn = screen.getByRole("link", { name: "Каталог" });
    expect(linkBtn).toHaveAttribute("data-slot", "button");
    expect(linkBtn).toHaveAttribute("href", "/catalog");
  });

  it("renders Input, Badge, and Skeleton with semantic token classes and data-slot contracts", () => {
    render(
      <div>
        <Input aria-label="Почта" placeholder="mail@example.com" />
        <Badge variant="secondary">Новинка</Badge>
        <Skeleton data-testid="skeleton-box" className="h-4 w-20" />
      </div>,
    );

    const input = screen.getByRole("textbox", { name: "Почта" });
    expect(input).toHaveAttribute("data-slot", "input");
    expect(input).toHaveClass("border-auth-control-border");

    const badge = screen.getByText("Новинка");
    expect(badge).toHaveAttribute("data-slot", "badge");

    const skeleton = screen.getByTestId("skeleton-box");
    expect(skeleton).toHaveAttribute("data-slot", "skeleton");
    expect(skeleton).toHaveClass("bg-skeleton");
  });
});
