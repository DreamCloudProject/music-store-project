import { describe, expect, it } from "vitest";

import {
  parallelEntitiesMachine,
  scenarioMachines,
  xorFocusMachine,
} from "../../ui/xstate-scenario-machines";

function send(
  machine: typeof xorFocusMachine | typeof parallelEntitiesMachine,
  state: Parameters<typeof machine.transition>[0],
  event: string,
) {
  return machine.transition(state, { type: event });
}

describe("parallelEntitiesMachine", () => {
  it("стартует с пустых ячеек и каталога", () => {
    const state = parallelEntitiesMachine.initialState;
    expect(state.matches("nav.catalog")).toBe(true);
    expect(state.matches("list.empty")).toBe(true);
    expect(state.matches("byId.empty")).toBe(true);
    expect(state.matches("indexes.empty")).toBe(true);
    expect(state.matches("potential.empty")).toBe(true);
  });

  it("PAGE — fan-out сразу в list, byId и indexes", () => {
    const state = send(
      parallelEntitiesMachine,
      parallelEntitiesMachine.initialState,
      "PAGE",
    );
    expect(state.matches("list.canon")).toBe(true);
    expect(state.matches("byId.units")).toBe(true);
    expect(state.matches("indexes.posting")).toBe(true);
    expect(state.matches("potential.empty")).toBe(true);
  });

  it("PAGE → SCROLL кладет хвост в potential и не ломает канон", () => {
    const afterPage = send(
      parallelEntitiesMachine,
      parallelEntitiesMachine.initialState,
      "PAGE",
    );
    const state = send(parallelEntitiesMachine, afterPage, "SCROLL");
    expect(state.matches("list.canon")).toBe(true);
    expect(state.matches("potential.tail")).toBe(true);
    expect(state.matches("byId.units")).toBe(true);
  });

  it("FILTER переводит list в draft, PAGE возвращает в канон", () => {
    const filtered = send(
      parallelEntitiesMachine,
      parallelEntitiesMachine.initialState,
      "FILTER",
    );
    expect(filtered.matches("list.draft")).toBe(true);
    const paged = send(parallelEntitiesMachine, filtered, "PAGE");
    expect(paged.matches("list.canon")).toBe(true);
    expect(paged.matches("byId.units")).toBe(true);
  });

  it("навигация — XOR экрана, RESET чистит ячейки", () => {
    const my = send(
      parallelEntitiesMachine,
      parallelEntitiesMachine.initialState,
      "OPEN_MY",
    );
    expect(my.matches("nav.my")).toBe(true);
    const playlist = send(parallelEntitiesMachine, my, "OPEN_PLAYLIST");
    expect(playlist.matches("nav.playlist")).toBe(true);
    const back = send(parallelEntitiesMachine, playlist, "BACK");
    expect(back.matches("nav.catalog")).toBe(true);

    const paged = send(parallelEntitiesMachine, back, "PAGE");
    const reset = send(parallelEntitiesMachine, paged, "RESET");
    expect(reset.matches("list.empty")).toBe(true);
    expect(reset.matches("byId.empty")).toBe(true);
    expect(reset.matches("indexes.empty")).toBe(true);
    expect(reset.matches("potential.empty")).toBe(true);
    expect(reset.matches("nav.catalog")).toBe(true);
  });
});

describe("xorFocusMachine", () => {
  it("ходит по цепи ingest: PAGE → UPSERT → INGEST → FOLD → HYDRATE", () => {
    expect(xorFocusMachine.initialState.matches("Catalog")).toBe(true);
    const list = send(xorFocusMachine, xorFocusMachine.initialState, "PAGE");
    expect(list.matches("TrackList")).toBe(true);
    const byid = send(xorFocusMachine, list, "UPSERT");
    expect(byid.matches("TrackById")).toBe(true);
    const indexes = send(xorFocusMachine, byid, "INGEST");
    expect(indexes.matches("Indexes")).toBe(true);
    const ids = send(xorFocusMachine, indexes, "FOLD");
    expect(ids.matches("TrackIds")).toBe(true);
    const draft = send(xorFocusMachine, ids, "HYDRATE");
    expect(draft.matches("TrackListDraft")).toBe(true);
    const backToList = send(xorFocusMachine, draft, "PAGE");
    expect(backToList.matches("TrackList")).toBe(true);
  });

  it("хвост и возврат: SCROLL → Potential, BACK → Catalog", () => {
    const list = send(xorFocusMachine, xorFocusMachine.initialState, "PAGE");
    const potential = send(xorFocusMachine, list, "SCROLL");
    expect(potential.matches("Potential")).toBe(true);
    const catalog = send(xorFocusMachine, potential, "BACK");
    expect(catalog.matches("Catalog")).toBe(true);
  });

  it("сайдбар: OPEN_MY → HYDRATE_MISSING → BACK, OPEN_PLAYLIST", () => {
    const my = send(xorFocusMachine, xorFocusMachine.initialState, "OPEN_MY");
    expect(my.matches("FavoriteIds")).toBe(true);
    const byid = send(xorFocusMachine, my, "HYDRATE_MISSING");
    expect(byid.matches("TrackById")).toBe(true);
    const catalog = send(xorFocusMachine, byid, "BACK");
    expect(catalog.matches("Catalog")).toBe(true);
    const playlist = send(xorFocusMachine, catalog, "OPEN_PLAYLIST");
    expect(playlist.matches("Playlist")).toBe(true);
    expect(send(xorFocusMachine, playlist, "BACK").matches("Catalog")).toBe(
      true,
    );
  });

  it("неизвестное событие не меняет состояние", () => {
    const stuck = send(xorFocusMachine, xorFocusMachine.initialState, "INGEST");
    expect(stuck.matches("Catalog")).toBe(true);
    expect(stuck.changed).toBe(false);
  });
});

describe("scenarioMachines", () => {
  it("содержит обе машины со скриптами", () => {
    expect(scenarioMachines.map((row) => row.id)).toEqual(["parallel", "xor"]);
    for (const scenario of scenarioMachines) {
      expect(scenario.title.length).toBeGreaterThan(0);
      expect(scenario.hint.length).toBeGreaterThan(0);
      expect(scenario.scripts.length).toBeGreaterThan(0);
      for (const script of scenario.scripts) {
        expect(script.events.length).toBeGreaterThan(0);
      }
    }
  });
});
