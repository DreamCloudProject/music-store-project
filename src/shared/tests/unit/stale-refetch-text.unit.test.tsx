import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StaleRefetchText } from "../../ui/stale-refetch-text";

describe("StaleRefetchText", () => {
  it("по умолчанию оставляет текст без анимации и передаёт HTML-пропсы", () => {
    render(
      <StaleRefetchText className="custom-text" title="Обновление">
        Трек
      </StaleRefetchText>,
    );
    const text = screen.getByText("Трек");
    expect(text.tagName).toBe("SPAN");
    expect(text).toHaveAttribute("data-slot", "stale-refetch-text");
    expect(text).toHaveAttribute("title", "Обновление");
    expect(text).toHaveClass("custom-text");
    expect(text).not.toHaveAttribute("data-stale-refetch");
    expect(text).not.toHaveClass("stale-refetch-text");
  });

  it("включает подсветку и очищает её при завершении обновления", () => {
    const { rerender } = render(
      <StaleRefetchText active style={{ color: "rgb(24, 24, 24)" }}>
        Трек
      </StaleRefetchText>,
    );
    const text = screen.getByText("Трек");
    expect(text).toHaveAttribute("data-stale-refetch");
    expect(text).toHaveClass("stale-refetch-text");
    expect(text.style.getPropertyValue("--stale-refetch-from")).toBe(
      "rgb(24, 24, 24)",
    );
    expect(text.style.getPropertyValue("--stale-refetch-to")).toBe(
      "var(--stale-refetch-highlight)",
    );
    rerender(<StaleRefetchText>Трек</StaleRefetchText>);
    expect(text).not.toHaveAttribute("data-stale-refetch");
    expect(text.style.getPropertyValue("--stale-refetch-from")).toBe("");
    expect(text.style.getPropertyValue("--stale-refetch-to")).toBe("");
    expect(text).not.toHaveClass("stale-refetch-text");
  });

  it("для светлого текста использует fallback-токен и поддерживает as=p", () => {
    render(
      <StaleRefetchText as="p" active style={{ color: "rgb(255, 255, 255)" }}>
        Трек
      </StaleRefetchText>,
    );
    const text = screen.getByText("Трек");
    expect(text.tagName).toBe("P");
    expect(text.style.getPropertyValue("--stale-refetch-from")).toBe(
      "var(--stale-refetch-fallback)",
    );
  });

  it("повторно применяет подсветку при замене HTML-элемента", () => {
    const { rerender } = render(
      <StaleRefetchText active>Трек</StaleRefetchText>,
    );
    const previous = screen.getByText("Трек");
    rerender(
      <StaleRefetchText active as="p">
        Трек
      </StaleRefetchText>,
    );
    const current = screen.getByText("Трек");
    expect(current).not.toBe(previous);
    expect(current).toHaveAttribute("data-stale-refetch");
    expect(previous).not.toHaveAttribute("data-stale-refetch");
    expect(previous.style.getPropertyValue("--stale-refetch-from")).toBe("");
  });
});
