/**
 * Unit-тесты Carousel (shadcn/embla bridge).
 *
 * embla-carousel-react мокается через vi.hoisted + vi.resetModules: сам хук
 * embla требует реальный DOM-контейнер и raf, в jsdom он не инициализируется,
 * поэтому подставляем управляемый фейковый api для проверки контракта
 * (opts/plugins/setApi, подписки select/reInit, очистка при unmount).
 */
import { render, screen, act, fireEvent } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const hoisted = vi.hoisted(() => {
  vi.resetModules();

  const makeApi = () => {
    const listeners = new Map<string, Set<(api: unknown) => void>>();
    const api = {
      canScrollPrev: vi.fn(() => true),
      canScrollNext: vi.fn(() => false),
      scrollPrev: vi.fn(),
      scrollNext: vi.fn(),
      on: vi.fn((event: string, cb: (a: unknown) => void) => {
        if (!listeners.has(event)) listeners.set(event, new Set());
        listeners.get(event)!.add(cb);
        return api;
      }),
      off: vi.fn((event: string, cb: (a: unknown) => void) => {
        listeners.get(event)?.delete(cb);
        return api;
      }),
      emit: (event: string) => {
        listeners.get(event)?.forEach((callback) => callback(api));
      },
    };
    return api;
  };

  const state = {
    api: null as ReturnType<typeof makeApi> | null,
    lastOpts: null as Record<string, unknown> | null,
    lastPlugins: null as unknown[] | null,
  };

  const useEmblaCarousel = vi.fn(
    (opts?: Record<string, unknown>, plugins?: unknown[]) => {
      state.lastOpts = opts ?? null;
      state.lastPlugins = plugins ?? null;
      const refCb = vi.fn();
      state.api ??= makeApi();
      return [refCb, state.api];
    },
  );

  return { useEmblaCarousel, state, makeApi };
});

vi.mock("embla-carousel-react", () => ({
  default: hoisted.useEmblaCarousel,
}));

const { Carousel, CarouselContent, CarouselItem, useCarousel } =
  await import("../../ui/carousel");

type CarouselApi = NonNullable<ReturnType<typeof hoisted.makeApi>>;

function flushApi(): CarouselApi {
  return hoisted.state.api as CarouselApi;
}

function fire(event: string) {
  flushApi().emit(event);
}

describe("Carousel — unit", () => {
  beforeEach(() => {
    hoisted.state.api = null;
    hoisted.state.lastOpts = null;
    hoisted.state.lastPlugins = null;
  });

  it("пробрасывает opts с axis по orientation и plugins в embla", async () => {
    const plugins = [{ name: "fake-plugin" }];
    render(
      <Carousel
        opts={{ loop: true }}
        plugins={plugins as never}
        orientation="vertical"
      >
        <CarouselContent>
          <CarouselItem>Слайд</CarouselItem>
        </CarouselContent>
      </Carousel>,
    );

    expect(hoisted.state.lastOpts).toMatchObject({ loop: true, axis: "y" });
    expect(hoisted.state.lastPlugins).toBe(plugins);
  });

  it("по умолчанию горизонтальная ось", () => {
    render(
      <Carousel>
        <CarouselContent>
          <CarouselItem>Слайд</CarouselItem>
        </CarouselContent>
      </Carousel>,
    );
    expect(hoisted.state.lastOpts).toMatchObject({ axis: "x" });
  });

  it("вызывает setApi с api после инициализации", () => {
    const setApi = vi.fn();
    render(
      <Carousel setApi={setApi}>
        <CarouselContent>
          <CarouselItem>Слайд</CarouselItem>
        </CarouselContent>
      </Carousel>,
    );
    expect(setApi).toHaveBeenCalledWith(flushApi());
  });

  it("рендерит data-slot на root/viewport/content/item и прокидывает ref/className", () => {
    const rootRef = vi.fn();
    const itemRef = vi.fn();
    render(
      <Carousel ref={rootRef} className="root-extra">
        <CarouselContent className="content-extra">
          <CarouselItem ref={itemRef} className="item-extra">
            Слайд
          </CarouselItem>
        </CarouselContent>
      </Carousel>,
    );

    const root = screen.getByRole("region");
    expect(root).toHaveAttribute("data-slot", "carousel");
    expect(root).toHaveClass("relative", "root-extra");
    expect(rootRef).toHaveBeenCalled();

    const viewport = root.querySelector('[data-slot="carousel-viewport"]');
    expect(viewport).not.toBeNull();
    expect(viewport).toHaveClass("overflow-hidden");

    const content = root.querySelector('[data-slot="carousel-content"]');
    expect(content).not.toBeNull();
    expect(content).toHaveClass("flex", "-ml-4", "content-extra");

    const item = screen.getByText("Слайд");
    expect(item).toHaveAttribute("data-slot", "carousel-item");
    expect(item).toHaveClass("basis-full", "pl-4", "item-extra");
    expect(itemRef).toHaveBeenCalled();
  });

  it("вертикальная ориентация меняет классы content/item на -mt-4/pt-4 и ось embla", () => {
    render(
      <Carousel orientation="vertical">
        <CarouselContent>
          <CarouselItem>Слайд</CarouselItem>
        </CarouselContent>
      </Carousel>,
    );
    expect(hoisted.state.lastOpts).toMatchObject({ axis: "y" });
    expect(screen.getByText("Слайд")).toHaveClass("pt-4");
    expect(
      document.querySelector('[data-slot="carousel-content"]'),
    ).toHaveClass("-mt-4", "flex-col");
  });

  it("scrollPrev/scrollNext вызывают методы api; клавиши стрелок триггерят прокрутку", () => {
    const setApi = vi.fn();
    render(
      <Carousel setApi={setApi}>
        <CarouselContent>
          <CarouselItem>Слайд</CarouselItem>
        </CarouselContent>
      </Carousel>,
    );
    const api = flushApi();

    const root = screen.getByRole("region");
    // Направление keyboard не менялось: ArrowLeft => prev, ArrowRight => next
    fireEvent.keyDown(root, { key: "ArrowLeft" });
    expect(api.scrollPrev).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(root, { key: "ArrowRight" });
    expect(api.scrollNext).toHaveBeenCalledTimes(1);
    // Другие клавиши не триггерят прокрутку
    fireEvent.keyDown(root, { key: "ArrowDown" });
    expect(api.scrollPrev).toHaveBeenCalledTimes(1);
    expect(api.scrollNext).toHaveBeenCalledTimes(1);
  });

  it("canScrollPrev/Next обновляются на select (canScroll true/false)", () => {
    let exposed: ReturnType<typeof useCarousel> | null = null;
    function Probe() {
      exposed = useCarousel();
      return null;
    }
    render(
      <Carousel>
        <Probe />
      </Carousel>,
    );
    const api = flushApi();

    // начальная синхронизация onSelect(api): canScrollPrev=true, canScrollNext=false
    expect(exposed!.canScrollPrev).toBe(true);
    expect(exposed!.canScrollNext).toBe(false);

    // эмулируем изменение состояния embla
    api.canScrollPrev.mockReturnValue(false);
    api.canScrollNext.mockReturnValue(true);
    act(() => {
      fire("select");
    });
    expect(exposed!.canScrollPrev).toBe(false);
    expect(exposed!.canScrollNext).toBe(true);
  });

  it("подписывается на select и reInit и отписывается от обеих при unmount (regression: утечка reInit)", () => {
    const { unmount } = render(
      <Carousel>
        <CarouselContent>
          <CarouselItem>Слайд</CarouselItem>
        </CarouselContent>
      </Carousel>,
    );
    const api = flushApi();
    expect(api.on).toHaveBeenCalledWith("select", expect.any(Function));
    expect(api.on).toHaveBeenCalledWith("reInit", expect.any(Function));

    unmount();

    // Регрессия: ранее off вызывался только для select, reInit оставался висеть
    const offEvents = (
      api.off as unknown as { mock: { calls: string[][] } }
    ).mock.calls.map((c) => c[0]);
    expect(offEvents).toContain("select");
    expect(offEvents).toContain("reInit");
  });

  it("при замене api setApi получает новый api, старые подписки очищаются", () => {
    const setApi = vi.fn();
    const first = render(
      <Carousel setApi={setApi}>
        <CarouselContent>
          <CarouselItem>Слайд</CarouselItem>
        </CarouselContent>
      </Carousel>,
    );
    expect(setApi).toHaveBeenCalledTimes(1);
    const previousApi = flushApi();

    hoisted.state.api = hoisted.makeApi();
    first.rerender(
      <Carousel setApi={setApi} opts={{ loop: true }}>
        <CarouselContent>
          <CarouselItem>Слайд</CarouselItem>
        </CarouselContent>
      </Carousel>,
    );
    expect(setApi).toHaveBeenCalledTimes(2);
    expect(setApi).toHaveBeenLastCalledWith(flushApi());
    expect(previousApi.off).toHaveBeenCalledWith(
      "select",
      expect.any(Function),
    );
    expect(previousApi.off).toHaveBeenCalledWith(
      "reInit",
      expect.any(Function),
    );
  });
});
