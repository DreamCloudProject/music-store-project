import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TrackFavoriteToggle } from "../../ui/TrackFavoriteToggle";

const mocks = vi.hoisted(() => ({
  useFavoriteSellerSkuIdsQuery: vi.fn(),
  useToggleTrackFavoriteMutation: vi.fn(),
  useFavoritePulse: vi.fn(),
}));

vi.mock("../../api/favorite-tracks.query", () => mocks);

const mutate = vi.fn();

function setup({
  data,
  pulse = null,
}: {
  data?: string[];
  pulse?: "add" | "remove" | null;
}) {
  mocks.useFavoriteSellerSkuIdsQuery.mockReturnValue({ data });
  mocks.useFavoritePulse.mockReturnValue(pulse);
  mocks.useToggleTrackFavoriteMutation.mockReturnValue({ mutate });

  return render(<TrackFavoriteToggle trackId="track-1" favorite={false} />);
}

describe("TrackFavoriteToggle", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("props favorite=false при data undefined: клик добавляет в избранное", () => {
    setup({ data: undefined });

    const button = screen.getByRole("button", { name: "Добавить в избранное" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(button).toHaveAttribute("data-favorite", "false");

    fireEvent.click(button);

    expect(mutate).toHaveBeenCalledTimes(1);
    expect(mutate).toHaveBeenCalledWith({ id: "track-1", favorite: true });
  });

  it("кеш ['track-1'] побеждает props favorite=false: клик убирает из избранного", () => {
    setup({ data: ["track-1"] });

    const button = screen.getByRole("button", { name: "Убрать из избранного" });
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(button).toHaveAttribute("data-favorite", "true");

    fireEvent.click(button);

    expect(mutate).toHaveBeenCalledTimes(1);
    expect(mutate).toHaveBeenCalledWith({ id: "track-1", favorite: false });
  });

  it("ненулевой pulse блокирует кнопку и не вызывает mutate", () => {
    setup({ data: undefined, pulse: "add" });

    const button = screen.getByRole("button", { name: "Добавить в избранное" });
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveAttribute("data-pulse", "add");
    expect(button).toBeDisabled();

    fireEvent.click(button);

    expect(mutate).not.toHaveBeenCalled();
  });
});
