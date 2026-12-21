import * as React from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { cva } from "class-variance-authority";

import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { ScrollArea } from "../ui/scroll-area";
import { Skeleton } from "../ui/skeleton";
import { StaleRefetchText } from "../ui/stale-refetch-text";
import { cn } from "../lib/utils";

/** Пункт меню выбора фильтра. */
export interface FilterSelectOption {
  /** Уникальное значение пункта в списке. */
  value: string;
  /** Видимый текст пункта. */
  label: string;
}

interface FilterSelectPropsBase {
  /** Пункты в порядке отображения, включая уже загруженные страницы. */
  options: FilterSelectOption[];
  /** Видимый текст кнопки открытия меню. */
  triggerLabel: string;
  /** Располагает пункты в горизонтальной ленте вместо вертикального списка. */
  horizontal?: boolean;
  /** Показывает индикаторы выбора, не меняя семантику пунктов. */
  showControls?: boolean;
  /** Приоритет драга (карусель): не открывать на pointerdown, только тап без сдвига. */
  preferDrag?: boolean;
  /** Показывает заглушки, пока данные загружаются впервые. */
  isPending?: boolean;
  /** Показывает заглушки в конце списка при загрузке следующей страницы. */
  isFetchingNextPage?: boolean;
  /** Указывает, что можно запросить следующую страницу. */
  hasNextPage?: boolean;
  /**
   * Запрашивает следующую страницу при достижении конца вертикального списка
   * или если открытый список не прокручивается по вертикали. Только при `hasNextPage` и вне загрузки.
   */
  onEndReached?: () => void;
  /** Значения устаревших пунктов: визуально приглушены, но остаются выбираемыми. */
  placeholderValues?: ReadonlySet<string>;
  /** Переопределяет доступное имя кнопки открытия меню. */
  "aria-label"?: string;
  /** Дополнительные классы внешнего контейнера. */
  className?: string;
}

/**
 * Множественный выбор: `selected` хранит набор значений, `onSelectedChange` получает новый набор.
 * Непустой `value` становится первым в наборе; `onValueChange` получает первый элемент
 * нового набора или пустую строку, если выбор сброшен.
 */
export type FilterSelectPropsMulti = FilterSelectPropsBase & {
  multiselect: true;
  selected: string[];
  onSelectedChange: (values: string[]) => void;
} & (
    | {
        value: string;
        onValueChange: (value: string) => void;
      }
    | {
        value?: undefined;
        onValueChange?: undefined;
      }
  );

/**
 * Одиночный выбор: `value` хранит выбранное значение, `onValueChange` получает новое значение
 * или пустую строку при сбросе. Необязательная пара `selected` / `onSelectedChange`
 * синхронизируется как список из одного элемента или пустой список.
 */
export type FilterSelectPropsSingle = FilterSelectPropsBase & {
  multiselect: false;
  value?: string;
  onValueChange: (value: string) => void;
} & (
    | {
        selected: string[];
        onSelectedChange: (values: string[]) => void;
      }
    | {
        selected?: undefined;
        onSelectedChange?: undefined;
      }
  );

/** Режим выбора определяется пропсом `multiselect`. */
export type FilterSelectProps =
  | FilterSelectPropsMulti
  | FilterSelectPropsSingle;

interface NormalizedFilterSelectValue {
  selected: string[];
  value: string;
}

function toggleSelected(values: string[], value: string): string[] {
  const nextSet = new Set(values);
  if (nextSet.has(value)) nextSet.delete(value);
  else nextSet.add(value);
  return Array.from(nextSet);
}

function updateSelection(
  props: FilterSelectProps,
  nextSelected: string[],
): NormalizedFilterSelectValue {
  const nextValue = {
    selected:
      nextSelected[0] == null
        ? nextSelected
        : [
            nextSelected[0],
            ...nextSelected.filter((item) => item !== nextSelected[0]),
          ],
    value: nextSelected[0] ?? "",
  };

  props.onSelectedChange?.(nextValue.selected);
  props.onValueChange?.(nextValue.value);

  return nextValue;
}

const filterSelectIndicatorClasses = cva("", {
  variants: {
    showControls: {
      true: "pl-[31px] pr-0 [&>span]:left-0 [&>span]:h-[19px] [&>span]:w-[19px] [&>span]:border [&>span]:border-current",
      false: "[&>span]:hidden pl-0 pr-0",
    },
    multiselect: { true: null, false: null },
  },
  compoundVariants: [
    {
      showControls: true,
      multiselect: true,
      class:
        "[&>span]:rounded-sm [&_svg]:text-current [&_svg]:size-[15px] [&_svg]:stroke-[3]",
    },
    {
      showControls: true,
      multiselect: false,
      class: "[&>span]:rounded-full [&_svg]:hidden",
    },
  ],
});

/** Управляемый выбор одного или нескольких фильтров из виртуализированного меню. */
export function FilterSelect(props: FilterSelectProps) {
  const {
    options,
    triggerLabel,
    horizontal = false,
    showControls = false,
    preferDrag = false,
    isPending = false,
    isFetchingNextPage = false,
    hasNextPage = false,
    onEndReached,
    placeholderValues,
    "aria-label": ariaLabel,
    className,
  } = props;

  const [open, setOpen] = React.useState(false);
  const [scrollElement, setScrollElement] =
    React.useState<HTMLDivElement | null>(null);
  const trackRef = React.useRef<{
    id: number;
    x: number;
    y: number;
  } | null>(null);
  const draggedRef = React.useRef(false);

  React.useEffect(() => {
    if (!preferDrag) return;
    const onMove = (event: PointerEvent) => {
      const track = trackRef.current;
      if (!track || event.pointerId !== track.id) return;
      const dx = event.clientX - track.x;
      const dy = event.clientY - track.y;
      if (dx * dx + dy * dy > 64) {
        draggedRef.current = true;
        setOpen(false);
      }
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [preferDrag]);

  const selected = props.value
    ? [
        props.value,
        ...(props.selected ?? []).filter((item) => item !== props.value),
      ]
    : (props.selected ?? []);
  const value = props.value ?? selected[0] ?? "";
  const selectedSet = new Set(selected);
  const tailSkeletons = isPending || isFetchingNextPage ? 5 : 0;
  const count = options.length + tailSkeletons;
  const rowSize = horizontal ? 140 : 52;
  // eslint-disable-next-line react-hooks/incompatible-library -- tanstack virtual
  const rowVirtualizer = useVirtualizer({
    count,
    horizontal,
    getScrollElement: () => scrollElement,
    estimateSize: () => rowSize,
    overscan: horizontal ? 8 : 2,
    enabled: open && count > 0,
    initialRect: horizontal
      ? { width: 400, height: 24 }
      : { width: 200, height: 233 },
  });
  React.useLayoutEffect(() => {
    if (!open || scrollElement == null) return;
    if (scrollElement.clientHeight === 0 && scrollElement.clientWidth === 0) {
      return;
    }
    rowVirtualizer.measure();
  }, [open, count, scrollElement, rowVirtualizer]);
  const measuredRows = rowVirtualizer.getVirtualItems();
  const virtualRows =
    measuredRows.length > 0
      ? measuredRows
      : Array.from({ length: Math.min(count, 12) }, (_, index) => ({
          index,
          key: index,
          start: index * rowSize,
          size: rowSize,
          end: (index + 1) * rowSize,
          lane: 0,
        }));
  const listSize = count * rowSize;
  const tryLoadMore = React.useCallback(() => {
    if (!hasNextPage || isFetchingNextPage || isPending) return;
    onEndReached?.();
  }, [hasNextPage, isFetchingNextPage, isPending, onEndReached]);
  React.useEffect(() => {
    if (!open || !hasNextPage || isFetchingNextPage || isPending) return;
    const id = requestAnimationFrame(() => {
      if (
        !scrollElement ||
        scrollElement.scrollHeight <= scrollElement.clientHeight + 2
      ) {
        tryLoadMore();
      }
    });
    return () => cancelAnimationFrame(id);
  }, [
    open,
    hasNextPage,
    isFetchingNextPage,
    isPending,
    options.length,
    scrollElement,
    tryLoadMore,
  ]);
  const triggerAriaLabel = props.multiselect
    ? (ariaLabel ??
      (selected.length
        ? `${triggerLabel}, ${selected.length} в наборе`
        : triggerLabel))
    : ariaLabel;
  const triggerClassName =
    "inline-flex items-center justify-center h-auto pt-[5.5px] pb-[9.5px] px-5 rounded-[60px] gap-0 text-center text-base font-normal leading-[1.15] tracking-[0.001em] border border-border-strong bg-transparent text-fg cursor-pointer select-none hover:bg-transparent hover:border-accent-hover hover:text-accent-hover active:bg-control-active-bg active:border-accent-active active:text-accent-active focus-visible:outline-none focus-visible:ring-0 focus-visible:bg-transparent focus-visible:border-accent-hover focus-visible:text-accent-hover";

  const triggerButton = (
    <Button
      variant="outline"
      className={triggerClassName}
      aria-label={triggerAriaLabel}
      {...(preferDrag
        ? { "aria-haspopup": "menu" as const, "aria-expanded": open }
        : {})}
      onPointerDown={
        preferDrag
          ? (event) => {
              if (event.button !== 0) return;
              trackRef.current = {
                id: event.pointerId,
                x: event.clientX,
                y: event.clientY,
              };
              draggedRef.current = false;
            }
          : undefined
      }
      onPointerUp={
        preferDrag
          ? (event) => {
              if (event.button !== 0) return;
              const track = trackRef.current;
              if (!track || event.pointerId !== track.id) return;
              trackRef.current = null;
              if (!draggedRef.current) setOpen((was) => !was);
            }
          : undefined
      }
      onPointerCancel={
        preferDrag
          ? () => {
              trackRef.current = null;
              draggedRef.current = false;
            }
          : undefined
      }
      onKeyDown={
        preferDrag
          ? (event) => {
              if (event.key !== "Enter" && event.key !== " ") return;
              event.preventDefault();
              setOpen((was) => !was);
            }
          : undefined
      }
    >
      {triggerLabel}
    </Button>
  );

  return (
    <div className={cn("relative", className)}>
      <DropdownMenu open={open} onOpenChange={setOpen}>
        {preferDrag ? (
          <span className="relative inline-flex">
            {triggerButton}
            {/*
              Триггер Radix только для якоря позиционирования.
              pointer-events-none: иначе pointerdown открывает меню и preventDefault ломает Embla.
            */}
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                tabIndex={-1}
                aria-hidden
                className="pointer-events-none absolute inset-0"
              />
            </DropdownMenuTrigger>
          </span>
        ) : (
          <DropdownMenuTrigger asChild>{triggerButton}</DropdownMenuTrigger>
        )}
        {props.multiselect && selected.length > 0 && (
          <Badge
            variant="default"
            className="absolute -top-2 -right-2 flex h-[26px] w-[26px] items-center justify-center rounded-full border-0 bg-badge px-0 pt-[7px] pb-[10px] text-[13px] leading-none text-white"
          >
            {selected.length}
          </Badge>
        )}
        <DropdownMenuContent
          align="start"
          sideOffset={10}
          aria-busy={isPending || isFetchingNextPage}
          className="w-auto min-w-[200px] max-w-[300%] rounded-[12px] border-0 bg-cover-bg p-[34px] text-fg shadow-none"
          onCloseAutoFocus={
            preferDrag ? (e: Event) => e.preventDefault() : undefined
          }
        >
          <ScrollArea
            viewportRef={setScrollElement}
            scrollbarOrientation={horizontal ? "horizontal" : "vertical"}
            onViewportScroll={(event) => {
              if (horizontal) return;
              const viewport = event.currentTarget;
              if (
                viewport.scrollHeight -
                  viewport.scrollTop -
                  viewport.clientHeight <
                40
              ) {
                tryLoadMore();
              }
            }}
            onWheel={(event) => {
              if (horizontal) return;
              if (!scrollElement) return;
              const atBottom =
                scrollElement.scrollHeight -
                  scrollElement.scrollTop -
                  scrollElement.clientHeight <
                2;
              if (atBottom && event.deltaY > 0) tryLoadMore();
            }}
            className={cn(
              "text-xl leading-[1.2] w-full min-h-0 min-w-0",
              horizontal
                ? "h-[calc(1.2em+1px)]"
                : hasNextPage || options.length > 5 || isPending
                  ? "h-[calc(5*1.2em+4*28px+1px)]"
                  : "max-h-[calc(5*1.2em+4*28px+1px)]",
            )}
          >
            {React.createElement(
              props.multiselect ? DropdownMenuGroup : DropdownMenuRadioGroup,
              {
                ...(props.multiselect
                  ? {}
                  : {
                      value,
                      onValueChange: (nextValue: string) =>
                        updateSelection(
                          props,
                          nextValue && nextValue !== value ? [nextValue] : [],
                        ),
                    }),
                className: cn(
                  "tracks-filter-list relative m-0 p-0 text-xl font-normal leading-[1.2] text-fg outline-none",
                  !horizontal && "pr-5",
                ),
                style: horizontal
                  ? {
                      width: listSize,
                      height: "1.2em",
                    }
                  : {
                      height: listSize,
                      width: "100%",
                    },
              },
              virtualRows.map((virtualRow) => {
                const opt =
                  virtualRow.index < options.length
                    ? options[virtualRow.index]
                    : undefined;
                const isPlaceholder =
                  opt != null && (placeholderValues?.has(opt.value) ?? false);
                return (
                  <div
                    key={
                      opt
                        ? isPlaceholder
                          ? `ph-${opt.value}`
                          : opt.value
                        : `skeleton-${virtualRow.index}`
                    }
                    data-index={virtualRow.index}
                    className={cn(
                      "absolute top-0 left-0",
                      isPlaceholder && "opacity-80",
                      horizontal
                        ? virtualRow.index < count - 1 && "pr-6"
                        : virtualRow.index < count - 1 && "pb-7",
                    )}
                    style={{
                      height: horizontal ? "1.2em" : virtualRow.size,
                      width: horizontal ? virtualRow.size : "100%",
                      transform: horizontal
                        ? `translateX(${virtualRow.start}px)`
                        : `translateY(${virtualRow.start}px)`,
                    }}
                  >
                    {opt ? (
                      React.createElement(
                        (props.multiselect
                          ? DropdownMenuCheckboxItem
                          : DropdownMenuRadioItem) as React.ElementType,
                        {
                          ...(props.multiselect
                            ? {
                                checked: selectedSet.has(opt.value),
                                onCheckedChange: () => {
                                  updateSelection(
                                    props,
                                    toggleSelected(selected, opt.value),
                                  );
                                },
                              }
                            : {
                                value: opt.value,
                              }),
                          onSelect: (e: Event) => e.preventDefault(),
                          className: cn(
                            cn(
                              "flex cursor-pointer items-center gap-3 rounded-sm px-0 py-0 text-xl leading-[1.2] text-fg outline-none transition-colors select-text !bg-transparent hover:!text-fg dark:hover:!text-accent-hover focus:!bg-transparent data-[highlighted]:!bg-transparent data-[highlighted]:text-fg dark:data-[highlighted]:text-accent-hover data-[highlighted]:ring-2 data-[highlighted]:ring-fg data-[highlighted]:ring-inset",
                              selectedSet.has(opt.value) &&
                                "dark:text-accent-selected underline underline-offset-[3px] hover:no-underline",
                            ),
                            filterSelectIndicatorClasses({
                              showControls,
                              multiselect: props.multiselect,
                            }),
                          ),
                        },
                        <StaleRefetchText
                          as="p"
                          active={isPlaceholder}
                          className="m-0"
                        >
                          {opt.label}
                        </StaleRefetchText>,
                      )
                    ) : (
                      <Skeleton
                        className="h-[1.2em] w-[8em] rounded-[2px]"
                        aria-hidden
                      />
                    )}
                  </div>
                );
              }),
            )}
          </ScrollArea>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
