import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { VizElkChart, type VizGraph } from "../../ui/viz-elk-chart";

const graph: VizGraph = {
  rootLabel: "тест",
  nodes: [
    { id: "a", label: "Узел A", parentId: null, initial: true },
    { id: "b", label: "Узел B", parentId: null, kind: "cell" },
    {
      id: "c",
      label: "Узел C",
      parentId: null,
      kind: "screen",
    },
  ],
  edges: [
    { id: "e-ab", source: "a", target: "b", label: "A→B" },
    { id: "e-ac", source: "a", target: "c", label: "A→C" },
  ],
};

async function renderChart(
  props: Partial<Parameters<typeof VizElkChart>[0]> = {},
) {
  const onNode = vi.fn();
  const onEdge = vi.fn();
  render(
    <VizElkChart
      graph={graph}
      activeIds={new Set()}
      enabledEdgeIds={props.enabledEdgeIds ?? new Set(["e-ab"])}
      onEdge={onEdge}
      onNode={props.onNode ?? onNode}
      badges={props.badges}
      center={props.center}
      pickEdgeId={props.pickEdgeId}
      focusIds={props.focusIds}
    />,
  );
  await waitFor(
    () => expect(screen.queryByText("раскладка ELK…")).not.toBeInTheDocument(),
    { timeout: 30_000 },
  );
  return { onNode, onEdge };
}

describe("VizElkChart", () => {
  it("не показывает старую раскладку при смене графа", async () => {
    const props = {
      activeIds: new Set<string>(),
      enabledEdgeIds: new Set<string>(),
      onEdge: vi.fn(),
    };
    const { rerender } = render(<VizElkChart {...props} graph={graph} />);
    await screen.findByText("Узел A", {}, { timeout: 30_000 });

    rerender(
      <VizElkChart
        {...props}
        graph={{
          rootLabel: "новый граф",
          nodes: [{ id: "next", label: "Новый узел", parentId: null }],
          edges: [],
        }}
      />,
    );
    expect(screen.getByText("раскладка ELK…")).toBeInTheDocument();
    expect(screen.queryByText("Узел A")).not.toBeInTheDocument();
    await screen.findByText("Новый узел", {}, { timeout: 30_000 });
    expect(screen.queryByText("раскладка ELK…")).not.toBeInTheDocument();
  }, 60_000);

  it("раскладывает граф и рисует узлы, метки и начальную точку", async () => {
    const { onNode } = await renderChart({ badges: { b: "canon" } });
    expect(screen.getByRole("button", { name: /Узел A/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Узел B/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Узел C/ })).toBeInTheDocument();
    expect(screen.getByText("canon")).toBeInTheDocument();
    expect(screen.getByText("экран")).toBeInTheDocument();
    const svg = document.querySelector("svg");
    expect(svg?.querySelector("circle")).not.toBeNull();
    expect(svg?.querySelectorAll("path").length).toBeGreaterThan(0);

    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: /Узел B/ }));
    expect(onNode).toHaveBeenCalledWith("b");
  }, 60_000);

  it("ребро включено, клик выбирает; выключенное ребро — disabled", async () => {
    const { onEdge } = await renderChart();
    const enabled = screen.getByRole("button", { name: "A→B" });
    expect(enabled).not.toBeDisabled();
    await userEvent.setup().click(enabled);
    expect(onEdge).toHaveBeenCalledWith("e-ab");

    const disabled = screen.getByRole("button", { name: "A→C" });
    expect(disabled).toBeDisabled();
    fireEvent.click(disabled);
    expect(onEdge).not.toHaveBeenCalledWith("e-ac");
  }, 60_000);

  it("кнопки зума меняют transform, fit и pan не падают", async () => {
    await renderChart();
    const zoomed = () =>
      Array.from(document.querySelectorAll("div")).find((node) =>
        node.style.transform.includes("scale"),
      );
    expect(zoomed()).toBeDefined();
    const before = zoomed()!.style.transform;

    await userEvent.setup().click(screen.getByTitle("больше"));
    expect(zoomed()!.style.transform).not.toBe(before);

    await userEvent.setup().click(screen.getByTitle("меньше"));
    await userEvent.setup().click(screen.getByTitle("вписать"));
    await userEvent.setup().click(screen.getByRole("button", { name: /✋/ }));
    expect(zoomed()).toBeDefined();
  }, 60_000);

  it("без onNode узлы — текст, не кнопки; center панирует без падения", async () => {
    const onEdge = vi.fn();
    render(
      <VizElkChart
        graph={graph}
        activeIds={new Set(["a"])}
        enabledEdgeIds={new Set(["e-ab"])}
        onEdge={onEdge}
        center={{ kind: "node", id: "b" }}
      />,
    );
    await waitFor(
      () =>
        expect(screen.queryByText("раскладка ELK…")).not.toBeInTheDocument(),
      { timeout: 30_000 },
    );
    expect(screen.queryByRole("button", { name: /Узел A/ })).toBeNull();
    expect(screen.getByText("Узел A")).toBeInTheDocument();
    expect(screen.getByText("тест")).toBeInTheDocument();
  }, 60_000);
});
