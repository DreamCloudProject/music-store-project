/**
 * Примеры-визуалы на каждый тип операции. Переиспользуют те же таблицы,
 * что информер деталей атласа: от/до + пары полей с gate / join / seq.
 * Привязка — к EdgeKind, не к конкретному ребру: тип один — визуал один.
 */

import type {
  CacheExampleField,
  CacheExampleNode,
} from "../ui/cache-draft-examples";
import type { EdgeKind } from "../ui/dsm-model";

export type OperationExample = {
  kind: EdgeKind;
  title: string;
  from: { caption: string };
  to: { caption: string };
  /** tone для стрелки FieldPair: write жёлтая, остальные синие. */
  tone?: "write";
  fields: readonly CacheExampleField[];
};

const ok = (value: string) => ({ value, status: "ok" as const });
const noCell = { value: null, status: "skeleton" as const };

const track = (id: string, name: string | null): CacheExampleNode => ({
  id: name ? ok(id) : { ...noCell, value: id },
  name: name ? ok(name) : noCell,
});

const draftId = (id: string): CacheExampleNode => ({
  id: { value: id, status: "shimmer" },
  name: noCell,
});

const noBody: CacheExampleNode = { id: noCell, name: noCell };

export const operationExamples: readonly OperationExample[] = [
  {
    kind: "upsert",
    title: "upsert · страница → тело единицы · 1:1 по id · overwrite persist",
    tone: "write",
    from: { caption: "Page" },
    to: { caption: "TrackById" },
    fields: [
      {
        key: "pages",
        title: "infinite · page seq × карточка 1:1",
        leftHeads: ["Page", "Track.id", "Track.name"],
        rightHeads: ["TrackById.id", "TrackById.name"],
        seqHeads: ["Page", "Track.id", "TrackById.id"],
        left: [
          {
            ...track("1", "page 1"),
            children: [
              { ...track("sellerSku1", "Dance Monkey"), gate: "upsert" },
              track("sellerSku2", "The Kids Are Coming"),
              track("sellerSku18", "Blinding Lights"),
            ],
          },
          {
            ...track("2", "page 2"),
            children: [
              track("sellerSku25", "Heartless"),
              track("sellerSku7", "Instant Crush"),
            ],
          },
        ],
        right: [
          { ...track("sellerSku1", "Dance Monkey"), gate: "upsert" },
          track("sellerSku2", "The Kids Are Coming"),
          track("sellerSku18", "Blinding Lights"),
          track("sellerSku25", "Heartless"),
          track("sellerSku7", "Instant Crush"),
        ],
      },
    ],
  },
  {
    kind: "ingest",
    title: "ingest · карточка → posting · GROUP BY столбца · не свой GET",
    tone: "write",
    from: { caption: "Card" },
    to: { caption: "Indexes" },
    fields: [
      {
        key: "byArtist",
        title: "byArtist",
        leftHeads: ["Track.id", "Track.name", "Artist.id"],
        rightHeads: ["Artist.id", "Track.id", "Track.name"],
        seqHeads: ["Track.id"],
        accentHeads: ["Artist.id"],
        left: [
          track("sellerSku1", "Dance Monkey"),
          track("sellerSku2", "The Kids Are Coming"),
          track("sellerSku18", "Blinding Lights"),
          track("sellerSku25", "Heartless"),
          track("sellerSku7", "Instant Crush"),
        ],
        right: [
          {
            id: ok("tones-and-i"),
            name: noCell,
            children: [track("sellerSku1", null), track("sellerSku2", null)],
          },
          {
            id: ok("the-weeknd"),
            name: noCell,
            children: [track("sellerSku18", null), track("sellerSku25", null)],
          },
          {
            id: ok("daft-punk"),
            name: noCell,
            children: [track("sellerSku7", null)],
          },
        ],
      },
    ],
  },
  {
    kind: "peek",
    title: "peek · ids × тела → выдача · join ∩ · без тела drop",
    from: { caption: "Sources" },
    to: { caption: "Draft" },
    fields: [
      {
        key: "hydrate",
        title: "гидратация · id среза + тело",
        join: "cap",
        leftHeads: ["TrackIds.id", "Track.name"],
        midHeads: ["TrackById.id", "TrackById.name"],
        rightHeads: ["Draft.id", "Draft.name"],
        left: [
          { ...draftId("sellerSku1"), gate: "keep" },
          { ...draftId("sellerSku2"), gate: "keep" },
          { ...draftId("sellerSku25"), gate: "drop" },
          { ...draftId("sellerSku7"), gate: "drop" },
        ],
        mid: [
          { ...track("sellerSku1", "Dance Monkey"), gate: "keep" },
          { ...track("sellerSku2", "The Kids Are Coming"), gate: "keep" },
          { ...track("sellerSku25", null), gate: "drop" },
          { ...track("sellerSku7", null), gate: "drop" },
        ],
        right: [
          { ...track("sellerSku1", "Dance Monkey"), gate: "keep" },
          { ...track("sellerSku2", "The Kids Are Coming"), gate: "keep" },
          { ...noBody, gate: "drop" },
          { ...noBody, gate: "drop" },
        ],
      },
    ],
  },
  {
    kind: "prefetch",
    title: "prefetch · missing единицы по hover · существующие не трогаем",
    from: { caption: "FavoriteIds" },
    to: { caption: "TrackById" },
    fields: [
      {
        key: "holes",
        title: "дыры · gate keep на существующих",
        leftHeads: ["Fav.id", "в byId?"],
        rightHeads: ["TrackById.id", "TrackById.name"],
        left: [
          { ...track("sellerSku1", "есть"), gate: "keep" },
          { ...track("sellerSku18", "есть"), gate: "keep" },
          { ...track("sellerSku40", "нет"), gate: "upsert" },
          { ...track("sellerSku41", "нет"), gate: "upsert" },
        ],
        right: [
          { ...track("sellerSku1", "Dance Monkey"), gate: "keep" },
          { ...track("sellerSku18", "Blinding Lights"), gate: "keep" },
          { ...track("sellerSku40", null), gate: "upsert" },
          { ...track("sellerSku41", null), gate: "upsert" },
        ],
      },
    ],
  },
  {
    kind: "params",
    title: "params · выбор фасета → identity среза · не peek тел",
    from: { caption: "Filter" },
    to: { caption: "TrackList.key" },
    fields: [
      {
        key: "choice",
        title: "выбор → часть queryKey",
        leftHeads: ["Filter.value", "в key?"],
        rightHeads: ["params", "Track.name"],
        seqHeads: ["params"],
        accentHeads: ["params"],
        left: [
          { ...track("tones-and-i", "выбран"), gate: "keep" },
          { ...track("pop", "выбран"), gate: "keep" },
          { ...track("the-weeknd", "—"), gate: "drop" },
        ],
        right: [
          { id: ok("artists=[tones-and-i]"), name: noCell, gate: "keep" },
          { id: ok("genres=[pop]"), name: noCell, gate: "keep" },
          {
            id: { value: null, status: "skeleton" },
            name: noCell,
            gate: "drop",
          },
        ],
      },
    ],
  },
  {
    kind: "placeholder",
    title: "placeholder · канон → черновик того же observer · shimmer",
    from: { caption: "TrackList" },
    to: { caption: "Draft" },
    fields: [
      {
        key: "shimmer",
        title: "шиммер до тела · не peek чужого ключа",
        leftHeads: ["Track.id", "Track.name"],
        rightHeads: ["Draft.id", "Draft.name"],
        left: [
          track("sellerSku1", "Dance Monkey"),
          track("sellerSku2", "The Kids Are Coming"),
          track("sellerSku40", null),
        ],
        right: [
          { ...draftId("sellerSku1"), gate: "keep" },
          { ...draftId("sellerSku2"), gate: "keep" },
          { ...noBody, gate: "drop" },
        ],
      },
    ],
  },
  {
    kind: "next-page",
    title: "next-page · page 2+ / reload хвост → potential · не цикл канона",
    tone: "write",
    from: { caption: "TrackList" },
    to: { caption: "Potential" },
    fields: [
      {
        key: "tail",
        title: "хвост · seq по страницам",
        leftHeads: ["Page", "Track.id", "Track.name"],
        rightHeads: ["Potential.id", "Track.name"],
        seqHeads: ["Page", "Track.id", "Potential.id"],
        left: [
          {
            ...track("1", "page 1"),
            children: [
              { ...track("sellerSku1", "Dance Monkey"), gate: "drop" },
              { ...track("sellerSku2", "The Kids Are Coming"), gate: "drop" },
            ],
          },
          {
            ...track("2", "page 2"),
            children: [
              { ...track("sellerSku25", "Heartless"), gate: "keep" },
              { ...track("sellerSku7", "Instant Crush"), gate: "keep" },
            ],
          },
        ],
        right: [
          { ...track("sellerSku25", "Heartless"), gate: "keep" },
          { ...track("sellerSku7", "Instant Crush"), gate: "keep" },
        ],
      },
    ],
  },
  {
    kind: "session",
    title: "session · logout снимает личное · clear, не setQueryData",
    tone: "write",
    from: { caption: "Session" },
    to: { caption: "FavoriteIds" },
    fields: [
      {
        key: "logout",
        title: "logout · gate drop на снятом",
        leftHeads: ["Session", "user"],
        rightHeads: ["Fav.id", "Track.name"],
        left: [
          { id: ok("username=roman"), name: noCell, gate: "drop" },
          { id: ok("username=null"), name: noCell, gate: "drop" },
        ],
        right: [
          { ...track("sellerSku1", "Dance Monkey"), gate: "drop" },
          { ...track("sellerSku40", null), gate: "drop" },
        ],
      },
    ],
  },
];

export function operationExampleOf(
  kind: EdgeKind,
): OperationExample | undefined {
  return operationExamples.find((row) => row.kind === kind);
}
