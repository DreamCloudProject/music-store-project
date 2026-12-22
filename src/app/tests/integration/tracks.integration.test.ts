import { describe, expect, it } from "vitest";

import { fetchTracksPage } from "@/widgets/tracks-catalog";

describe("fetchTracksPage", () => {
  it("returns tracks from the mocked CMS bean API", async () => {
    const page = await fetchTracksPage({
      offset: 0,
      limit: 10,
    });

    expect(page.items.length).toBeGreaterThan(0);
    expect(page.items[0]).toEqual(
      expect.objectContaining({
        id: expect.any(String),
      }),
    );
    const genre = page.items[0]?.attributeValues?.find(
      (av) => av.attributeId === "genre",
    );
    expect(genre?.mswTranslations?.some((row) => row.text.trim())).toBe(true);
  });
});
