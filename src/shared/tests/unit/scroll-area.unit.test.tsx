import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ScrollArea } from "../../ui/scroll-area";

describe("ScrollArea", () => {
  it("пробрасывает ref на корневой узел", () => {
    const ref = createRef<HTMLDivElement>();

    render(<ScrollArea ref={ref}>Контент</ScrollArea>);

    expect(ref.current).toBeInstanceOf(HTMLDivElement);
    expect(ref.current).toContainElement(screen.getByText("Контент"));
  });

  it("применяет переданный className", () => {
    const ref = createRef<HTMLDivElement>();

    render(
      <ScrollArea ref={ref} className="custom-scroll-area">
        Контент
      </ScrollArea>,
    );

    expect(ref.current).toHaveClass(
      "relative",
      "overflow-hidden",
      "custom-scroll-area",
    );
  });

  it("отрисовывает children", () => {
    render(
      <ScrollArea>
        <p>Дочерний элемент</p>
      </ScrollArea>,
    );

    expect(screen.getByText("Дочерний элемент")).toBeInTheDocument();
  });

  it("viewportRef указывает на Viewport", () => {
    const viewportRef = createRef<HTMLDivElement>();

    render(<ScrollArea viewportRef={viewportRef}>Контент</ScrollArea>);

    expect(viewportRef.current).toBeInstanceOf(HTMLDivElement);
    expect(viewportRef.current).toHaveAttribute(
      "data-radix-scroll-area-viewport",
    );
    expect(viewportRef.current).toContainElement(screen.getByText("Контент"));
  });

  it("onViewportScroll вызывается при прокрутке Viewport", () => {
    const onViewportScroll = vi.fn();
    const viewportRef = createRef<HTMLDivElement>();

    render(
      <ScrollArea viewportRef={viewportRef} onViewportScroll={onViewportScroll}>
        Контент
      </ScrollArea>,
    );

    fireEvent.scroll(viewportRef.current as HTMLDivElement);

    expect(onViewportScroll).toHaveBeenCalledTimes(1);
  });

  it('scrollbarOrientation="horizontal" → горизонтальная полоса прокрутки', () => {
    const { container } = render(
      <ScrollArea type="always" scrollbarOrientation="horizontal">
        Контент
      </ScrollArea>,
    );

    const scrollbar = container.querySelector(
      '[data-orientation="horizontal"]',
    );

    expect(scrollbar).not.toBeNull();
    expect(scrollbar).toHaveClass("h-1", "w-full", "flex-col");
  });

  it("по умолчанию полоса прокрутки вертикальная", () => {
    const { container } = render(
      <ScrollArea type="always">Контент</ScrollArea>,
    );

    const scrollbar = container.querySelector('[data-orientation="vertical"]');

    expect(scrollbar).not.toBeNull();
    expect(scrollbar).toHaveClass("h-full", "w-1");
  });
});
