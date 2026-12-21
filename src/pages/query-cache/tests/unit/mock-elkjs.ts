type ElkLayoutInput = {
  id: string;
  edges?: {
    id: string;
    labels?: { text: string; width: number; height: number }[];
  }[];
  children?: { id: string; width?: number; height?: number }[];
};

type FailFlagHost = typeof globalThis & { __vizElkFail?: boolean };

/**
 * Детерминированная подмена ELK: листья в ряд, ребра прямыми секциями.
 * `__vizElkFail` заставляет layout отклониться — для ветки ошибки в чарте.
 */
export function mockElkjsFactory() {
  class ELK {
    layout(graph: ElkLayoutInput) {
      if ((globalThis as FailFlagHost).__vizElkFail) {
        return Promise.reject(new Error("ELK layout failed"));
      }
      if (graph.edges) {
        let x = 0;
        const children = (graph.children ?? []).map((child) => {
          const node = {
            id: child.id,
            x,
            y: 0,
            width: child.width ?? 128,
            height: child.height ?? 64,
          };
          x += node.width + 140;
          return node;
        });
        const edges = (graph.edges ?? []).map((edge, index) => ({
          id: edge.id,
          sections: [
            {
              startPoint: { x: 0, y: 20 + index * 40 },
              endPoint: { x: 220, y: 20 + index * 40 },
            },
          ],
          labels: edge.labels,
        }));
        return Promise.resolve({
          id: graph.id,
          width: Math.max(x, 480),
          height: 600,
          children,
          edges,
        });
      }
      let x = 0;
      const children = (graph.children ?? []).map((child) => {
        const node = {
          id: child.id,
          x,
          y: 0,
          width: child.width ?? 200,
          height: child.height ?? 120,
        };
        x += node.width + 120;
        return node;
      });
      return Promise.resolve({
        id: graph.id,
        width: Math.max(x, 480),
        height: 600,
        children,
      });
    }
  }
  return { default: ELK };
}
