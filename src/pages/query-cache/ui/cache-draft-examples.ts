import type { CacheCellId } from "../ui/cache-graph-model";

export type CacheExampleStatus = "ok" | "shimmer" | "skeleton";
export type CacheExampleValue = {
  value: string | null;
  status: CacheExampleStatus;
};
export type CacheExampleNode = {
  prefix?: number;
  gate?: "keep" | "drop" | "upsert";
  id: CacheExampleValue;
  name: CacheExampleValue;
  extra?: CacheExampleValue;
  children?: readonly CacheExampleNode[];
};
export type CacheExampleField = {
  key: string;
  title: string;
  join?: "cap" | "cup";
  leftHeads: readonly string[];
  midHeads?: readonly string[];
  rightHeads: readonly string[];
  seqHeads?: readonly string[];
  accentHeads?: readonly string[];
  left: readonly CacheExampleNode[];
  mid?: readonly CacheExampleNode[];
  right: readonly CacheExampleNode[];
};
export type CacheDraftExample = {
  id: string;
  title: string;
  tone?: "write";
  from: { cell: CacheCellId; caption: string };
  to: { cell: CacheCellId; caption: string };
  fields: readonly CacheExampleField[];
};

const noBody = {
  id: { value: null, status: "skeleton" },
  name: { value: null, status: "skeleton" },
} as const satisfies CacheExampleNode;

const trackId = (value: string): CacheExampleNode => ({
  id: { value, status: "ok" },
  name: { value: null, status: "skeleton" },
});

const draftId = (value: string): CacheExampleNode => ({
  id: { value, status: "shimmer" },
  name: { value: null, status: "skeleton" },
});

const facet = (
  id: string,
  children: readonly CacheExampleNode[],
): CacheExampleNode => ({
  id: { value: id, status: "ok" },
  name: { value: null, status: "skeleton" },
  children,
});

const track = (
  id: string,
  name: { value: string; status: "ok" | "shimmer" } | null,
): CacheExampleNode =>
  name
    ? { id: { value: id, status: name.status }, name }
    : {
        id: { value: id, status: "ok" },
        name: { value: null, status: "skeleton" },
      };

const card = (id: string, name: string, extra: string): CacheExampleNode => ({
  ...track(id, { value: name, status: "ok" }),
  extra: { value: extra, status: "ok" },
});

const ingestCards = [
  {
    id: "sellerSku1",
    name: "Dance Monkey",
    artist: "tones-and-i",
    genre: "pop",
    sku: "tones-and-i-dance-monkey",
  },
  {
    id: "sellerSku2",
    name: "The Kids Are Coming",
    artist: "tones-and-i",
    genre: "pop",
    sku: "tones-and-i-the-kids-are-coming",
  },
  {
    id: "sellerSku18",
    name: "Blinding Lights",
    artist: "the-weeknd",
    genre: "synth-pop",
    sku: "the-weeknd-blinding-lights",
  },
  {
    id: "sellerSku25",
    name: "Heartless",
    artist: "the-weeknd",
    genre: "synth-pop",
    sku: "the-weeknd-heartless",
  },
  {
    id: "sellerSku7",
    name: "Instant Crush",
    artist: "daft-punk",
    genre: "electronic",
    sku: "daft-punk-instant-crush",
  },
] as const;

const trackIdsFromArtistSlice: readonly CacheExampleNode[] = [
  draftId("sellerSku1"),
  draftId("sellerSku2"),
  draftId("sellerSku18"),
  draftId("sellerSku25"),
  draftId("sellerSku7"),
];

export const cacheDraftExamples: readonly CacheDraftExample[] = [
  {
    id: "list-byid-body",
    title: "канон · карточка страницы → тело единицы · 1:1 upsert ключа",
    tone: "write",
    from: { cell: "list", caption: "Page" },
    to: { cell: "byid", caption: "TrackById" },
    fields: [
      {
        key: "pages",
        title: "infinite · page seq × карточка 1:1",
        leftHeads: ["Page", "Track.id", "Track.name"],
        rightHeads: ["TrackById.id", "TrackById.name"],
        seqHeads: ["Page", "Track.id", "TrackById.id"],
        left: [
          facet("1", [
            {
              ...track("sellerSku1", { value: "Dance Monkey", status: "ok" }),
              gate: "upsert",
            },
            track("sellerSku2", { value: "The Kids Are Coming", status: "ok" }),
            track("sellerSku18", { value: "Blinding Lights", status: "ok" }),
          ]),
          facet("2", [
            track("sellerSku25", { value: "Heartless", status: "ok" }),
            track("sellerSku7", { value: "Instant Crush", status: "ok" }),
          ]),
        ],
        right: [
          {
            ...track("sellerSku1", { value: "Dance Monkey", status: "ok" }),
            gate: "upsert",
          },
          track("sellerSku2", { value: "The Kids Are Coming", status: "ok" }),
          track("sellerSku18", { value: "Blinding Lights", status: "ok" }),
          track("sellerSku25", { value: "Heartless", status: "ok" }),
          track("sellerSku7", { value: "Instant Crush", status: "ok" }),
        ],
      },
    ],
  },
  {
    id: "list-indexes-post",
    title: "ingest · карточка → posting · GROUP BY столбца",
    tone: "write",
    from: { cell: "list", caption: "Card" },
    to: { cell: "indexes", caption: "Indexes" },
    fields: [
      {
        key: "byArtist",
        title: "byArtist",
        leftHeads: ["Track.id", "Track.name", "Artist.id"],
        rightHeads: ["Artist.id", "Track.id", "Track.name"],
        seqHeads: ["Track.id"],
        accentHeads: ["Artist.id"],
        left: ingestCards.map((row) => card(row.id, row.name, row.artist)),
        right: [
          facet("tones-and-i", [trackId("sellerSku1"), trackId("sellerSku2")]),
          facet("the-weeknd", [trackId("sellerSku18"), trackId("sellerSku25")]),
          facet("daft-punk", [trackId("sellerSku7")]),
        ],
      },
      {
        key: "byGenre",
        title: "byGenre",
        leftHeads: ["Track.id", "Track.name", "Genre.id"],
        rightHeads: ["Genre.id", "Track.id", "Track.name"],
        seqHeads: ["Track.id"],
        accentHeads: ["Genre.id"],
        left: ingestCards.map((row) => card(row.id, row.name, row.genre)),
        right: [
          facet("pop", [trackId("sellerSku1"), trackId("sellerSku2")]),
          facet("synth-pop", [trackId("sellerSku18"), trackId("sellerSku25")]),
          facet("electronic", [trackId("sellerSku7")]),
        ],
      },
      {
        key: "bySku",
        title: "bySku",
        leftHeads: ["Track.id", "Track.name", "Sku.id"],
        rightHeads: ["Sku.id", "Track.id", "Track.name"],
        seqHeads: ["Track.id", "Sku.id"],
        accentHeads: ["Sku.id"],
        left: ingestCards.map((row) => card(row.id, row.name, row.sku)),
        right: ingestCards.map((row) => ({
          id: { value: row.sku, status: "ok" as const },
          name: { value: null, status: "skeleton" as const },
          children: [trackId(row.id)],
        })),
      },
    ],
  },
  {
    id: "indexes-list-draft",
    title: "TrackIds · не ключ · id шиммер · имя нет",
    from: { cell: "indexes", caption: "Indexes" },
    to: { cell: "list", caption: "TrackIds" },
    fields: [
      {
        key: "byArtist",
        title: "byArtist",
        leftHeads: ["Artist.id", "Track.id", "Track.name"],
        rightHeads: ["TrackIds.id", "Track.name"],
        left: [
          facet("tones-and-i", [trackId("sellerSku1"), trackId("sellerSku2")]),
          facet("the-weeknd", [trackId("sellerSku18"), trackId("sellerSku25")]),
          facet("daft-punk", [trackId("sellerSku7")]),
        ],
        right: trackIdsFromArtistSlice,
      },
      {
        key: "byGenre",
        title: "byGenre",
        leftHeads: ["Genre.id", "Track.id", "Track.name"],
        rightHeads: ["TrackIds.id", "Track.name"],
        left: [
          facet("pop", [trackId("sellerSku1"), trackId("sellerSku2")]),
          facet("synth-pop", [trackId("sellerSku18"), trackId("sellerSku25")]),
          facet("electronic", [trackId("sellerSku7")]),
        ],
        right: trackIdsFromArtistSlice,
      },
      {
        key: "bySku",
        title: "bySku",
        leftHeads: ["Sku.id", "Track.id", "Track.name"],
        rightHeads: ["TrackIds.id", "Track.name"],
        seqHeads: ["Sku.id", "TrackIds.id"],
        left: [
          {
            id: { value: "tones-and-i-dance-monkey", status: "ok" },
            name: { value: null, status: "skeleton" },
            children: [trackId("sellerSku1")],
          },
          {
            id: { value: "the-weeknd-blinding-lights", status: "ok" },
            name: { value: null, status: "skeleton" },
            children: [trackId("sellerSku18")],
          },
          {
            id: { value: "m83-midnight-city", status: "ok" },
            name: { value: null, status: "skeleton" },
            children: [noBody],
          },
          {
            id: { value: "the-weeknd-heartless", status: "ok" },
            name: { value: null, status: "skeleton" },
            children: [trackId("sellerSku25")],
          },
          {
            id: { value: "daft-punk-instant-crush", status: "ok" },
            name: { value: null, status: "skeleton" },
            children: [trackId("sellerSku7")],
          },
        ],
        right: [
          draftId("sellerSku1"),
          draftId("sellerSku18"),
          noBody,
          draftId("sellerSku25"),
          draftId("sellerSku7"),
        ],
      },
    ],
  },
  {
    id: "byid-list-draft",
    title: "гидратация TrackIds × ById → Draft · без тела drop",
    from: { cell: "byid", caption: "TrackIds" },
    to: { cell: "list", caption: "Draft" },
    fields: [
      {
        key: "units",
        title: "гидратация · id среза + тело",
        join: "cap",
        leftHeads: ["TrackIds.id", "Track.name"],
        midHeads: ["TrackById.id", "TrackById.name"],
        rightHeads: ["Draft.id", "Draft.name"],
        left: [
          { ...draftId("sellerSku1"), gate: "keep" },
          { ...draftId("sellerSku2"), gate: "keep" },
          { ...draftId("sellerSku18"), gate: "keep" },
          { ...draftId("sellerSku25"), gate: "drop" },
          { ...draftId("sellerSku7"), gate: "drop" },
        ],
        mid: [
          {
            ...track("sellerSku1", {
              value: "Dance Monkey",
              status: "shimmer",
            }),
            gate: "keep",
          },
          {
            ...track("sellerSku2", {
              value: "The Kids Are Coming",
              status: "ok",
            }),
            gate: "keep",
          },
          {
            ...track("sellerSku18", { value: "Blinding Lights", status: "ok" }),
            gate: "keep",
          },
          { ...track("sellerSku25", null), gate: "drop" },
          { ...track("sellerSku7", null), gate: "drop" },
        ],
        right: [
          {
            ...track("sellerSku1", {
              value: "Dance Monkey",
              status: "shimmer",
            }),
            gate: "keep",
          },
          {
            ...track("sellerSku2", {
              value: "The Kids Are Coming",
              status: "shimmer",
            }),
            gate: "keep",
          },
          {
            ...track("sellerSku18", {
              value: "Blinding Lights",
              status: "shimmer",
            }),
            gate: "keep",
          },
          { ...noBody, gate: "drop" },
          { ...noBody, gate: "drop" },
        ],
      },
    ],
  },
];

export function exampleOfLink(linkId: string) {
  return cacheDraftExamples.find((row) => row.id === linkId);
}

export function draftExamplesOf(pick: CacheCellId) {
  return cacheDraftExamples.filter(
    (row) => row.from.cell === pick || row.to.cell === pick,
  );
}
