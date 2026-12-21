import { Machine } from "xstate";

/**
 * Аналогия, не формальный атлас: ячейки — параллельные регионы (сосуществуют),
 * сайдбар — XOR. Событие одно на всю машину, как в старом viz: PAGE сразу
 * пишет list + byId + indexes, как rememberTrack.
 */
export const parallelEntitiesMachine = Machine({
  id: "session",
  type: "parallel",
  states: {
    nav: {
      initial: "catalog",
      states: {
        catalog: {
          on: { OPEN_MY: "my", OPEN_PLAYLIST: "playlist", RESET: "catalog" },
        },
        playlist: {
          on: { BACK: "catalog", OPEN_MY: "my", RESET: "catalog" },
        },
        my: {
          on: { BACK: "catalog", OPEN_PLAYLIST: "playlist", RESET: "catalog" },
        },
      },
    },
    list: {
      initial: "empty",
      states: {
        empty: { on: { PAGE: "canon", FILTER: "draft" } },
        canon: { on: { FILTER: "draft", SCROLL: "canon", RESET: "empty" } },
        draft: { on: { PAGE: "canon", CLEAR_FILTER: "canon", RESET: "empty" } },
      },
    },
    byId: {
      initial: "empty",
      states: {
        empty: { on: { PAGE: "units", HYDRATE_MISSING: "units" } },
        units: { on: { RESET: "empty" } },
      },
    },
    indexes: {
      initial: "empty",
      states: {
        empty: { on: { PAGE: "posting" } },
        posting: { on: { FILTER: "posting", RESET: "empty" } },
      },
    },
    potential: {
      initial: "empty",
      states: {
        empty: { on: { SCROLL: "tail" } },
        tail: { on: { RESET: "empty" } },
      },
    },
  },
});

/**
 * Наивная аналогия «фокус = XOR-состояние»: токен ходит по сущностям.
 * Play — увидеть, что upsert «покидает» TrackList, хотя в атласе место остаётся.
 */
export const xorFocusMachine = Machine({
  id: "focus",
  initial: "Catalog",
  states: {
    Catalog: {
      on: {
        PAGE: "TrackList",
        FILTER: "Indexes",
        OPEN_MY: "FavoriteIds",
        OPEN_PLAYLIST: "Playlist",
      },
    },
    TrackList: {
      on: {
        UPSERT: "TrackById",
        SCROLL: "Potential",
        FILTER: "Indexes",
        OPEN_MY: "FavoriteIds",
        OPEN_PLAYLIST: "Playlist",
      },
    },
    TrackById: {
      on: { INGEST: "Indexes", HYDRATE: "TrackListDraft", BACK: "Catalog" },
    },
    Indexes: {
      on: { FOLD: "TrackIds", INGEST: "Indexes" },
    },
    TrackIds: {
      on: { HYDRATE: "TrackListDraft" },
    },
    TrackListDraft: {
      on: { PAGE: "TrackList" },
    },
    Potential: {
      on: { PAGE: "TrackList", BACK: "Catalog" },
    },
    FavoriteIds: {
      on: { HYDRATE_MISSING: "TrackById", BACK: "Catalog" },
    },
    Playlist: {
      on: { BACK: "Catalog", OPEN_MY: "FavoriteIds" },
    },
  },
});

export const scenarioMachines = [
  {
    id: "parallel",
    title: "параллель ячеек",
    hint: "места сосуществуют · сайдбар XOR · PAGE = fan-out записи",
    machine: parallelEntitiesMachine,
    scripts: [
      { id: "home", label: "главная", events: ["PAGE", "SCROLL"] },
      { id: "filter", label: "фильтр", events: ["PAGE", "FILTER"] },
      {
        id: "xor",
        label: "сайдбар XOR",
        events: ["PAGE", "OPEN_MY", "HYDRATE_MISSING"],
      },
      { id: "back", label: "назад", events: ["BACK"] },
      { id: "reset", label: "reset", events: ["RESET"] },
    ],
  },
  {
    id: "xor",
    title: "XOR фокус",
    hint: "один токен по сущностям · upsert уводит с TrackList",
    machine: xorFocusMachine,
    scripts: [
      {
        id: "home",
        label: "цепь ingest",
        events: ["PAGE", "UPSERT", "INGEST", "FOLD", "HYDRATE"],
      },
      {
        id: "xor",
        label: "сайдбар XOR",
        events: ["OPEN_MY", "HYDRATE_MISSING", "BACK"],
      },
      {
        id: "filter",
        label: "peek индекса",
        events: ["FILTER", "FOLD", "HYDRATE"],
      },
    ],
  },
] as const;
