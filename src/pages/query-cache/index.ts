/**
 * @remarks ВРЕМЕННАЯ ИСТОРИЯ В ПРИЛОЖЕНИИ — НЕ ЧАСТЬ ДИЗАЙН-СИСТЕМЫ.
 * Страница /query-cache существует здесь только чтобы не поднимать отдельное
 * приложение и не гонять Storybook для визуализаций кеша. Контент сырой,
 * требует доработки и скоро переедет в Storybook как story, после чего
 * роут и этот слайс будут удалены из приложения. Не использовать как
 * образец для дизайн-системы; из целей coverage исключено
 * (vitest.unit.config.ts).
 */
export {
  bagExceptions,
  bagKindEdges,
  bagMembers,
  bagOf,
  bagOpMark,
  bagPlaceMembers,
  bags,
  clusterBlocks,
  configEdgeIds,
  configs,
  configsUsingBag,
  configsUsingEdge,
  configsUsingPlace,
  edges,
  edgesInCell,
  edgesTouching,
  places,
} from "./ui/dsm-model";
export type { Bag, ConfigId, EdgeKind } from "./ui/dsm-model";
export { QueryCacheDsm } from "./ui/QueryCacheDsm";
export { QueryCacheGraph } from "./ui/QueryCacheGraph";
export { QueryCacheManifest } from "./ui/QueryCacheManifest";
export { QueryCachePomsets } from "./ui/QueryCachePomsets";
export { QueryCachePage } from "./ui/QueryCachePage";
export { QueryCacheXstatePlayer } from "./ui/QueryCacheXstatePlayer";
