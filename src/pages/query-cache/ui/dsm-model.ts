/**
 * Политика мест/рёбер. formula = computed, source = reactive.
 *
 * Мешок (`shape: "antichain"`) — не Sequence членов и не «все места на рельсе параллельны».
 * Кадр (`step.inner`) — happens-before мешков: внутренний мешок должен быть разрешён,
 * прежде чем его dst участвует во внешней антицепи. Параллельны только члены одного мешка.
 * Порядок выдачи — на сущности (`sort: "seq"` / `"slice"`), не приоритет ребра в мешке.
 * Операция (`op` + `kind`) одна на мешок: dir "out" — на ребре до развилки, "in" — после схода.
 *
 * Исключения (если найдутся — дополнить, не ломать универсальный peek/ingest):
 * см. `bagExceptions`.
 */

export type PlaceSort = "unit" | "set" | "seq" | "slice" | "session";
export type PlaceLock = "source" | "formula";
export type EdgeKind =
  | "upsert"
  | "ingest"
  | "peek"
  | "prefetch"
  | "params"
  | "next-page"
  | "placeholder"
  | "session";

export const clusters = [
  { id: "session", title: "сессия" },
  { id: "tracks", title: "треки" },
  { id: "playlists", title: "плейлисты" },
  { id: "filters", title: "фильтры" },
  { id: "favorites", title: "избранное" },
  { id: "player", title: "плеер" },
] as const;

export type ClusterId = (typeof clusters)[number]["id"];

export const places = [
  {
    id: "session",
    cluster: "session",
    sort: "session",
    lock: "source",
    short: "Session",
    label: "Session",
    key: "сессия",
    note: "logout сбрасывает личное",
  },
  {
    id: "track_byid",
    cluster: "tracks",
    sort: "unit",
    lock: "source",
    short: "TrackById",
    label: "TrackById",
    key: '["tracks","byId",id]',
    note: "карточка. persist — тень страниц списка",
  },
  {
    id: "list_canon",
    cluster: "tracks",
    sort: "slice",
    lock: "source",
    short: "TrackList",
    label: "TrackList",
    key: '["tracks","list",params]',
    note: "канон сети page 1. persist — пустые params. не черновик",
  },
  {
    id: "list_draft",
    cluster: "tracks",
    sort: "slice",
    lock: "formula",
    short: "TrackListDraft",
    label: "TrackListDraft",
    key: "placeholderData(TrackList)",
    note: "слот того же observer, что TrackList. не ключ и не peek. шиммер: TrackIds + тела TrackById",
  },
  {
    id: "list_potential",
    cluster: "tracks",
    sort: "slice",
    lock: "formula",
    short: "TrackListPotential",
    label: "TrackListPotential",
    key: '["tracks","potential"]',
    note: "хвост page 2+ / reload. RAM-ключ potential, как Filter*Potential. не persist",
  },
  {
    id: "by_sku",
    cluster: "tracks",
    sort: "set",
    lock: "formula",
    short: "TrackBySku",
    label: "TrackBySku",
    key: '["tracks","indexes"].bySku',
    note: "posting sku→TrackById. конверт indexes, не свой queryKey",
  },
  {
    id: "by_artist",
    cluster: "tracks",
    sort: "set",
    lock: "formula",
    short: "TrackByArtist",
    label: "TrackByArtist",
    key: '["tracks","indexes"].byArtist',
    note: "карта артист→id[]. posting list треков, не срез TrackList",
  },
  {
    id: "by_genre",
    cluster: "tracks",
    sort: "set",
    lock: "formula",
    short: "TrackByGenre",
    label: "TrackByGenre",
    key: '["tracks","indexes"].byGenre',
    note: "карта жанр→id[]. posting list треков, не срез TrackList",
  },
  {
    id: "seller_ids",
    cluster: "tracks",
    sort: "set",
    lock: "formula",
    short: "TrackIds",
    label: "TrackIds",
    key: "sellerIdsForParams",
    note: "id после антицепи индексов, до тел. порядок не здесь: после ops можно восстановить с seq-члена (TrackSkuIds). CMS SellerSKU = Track",
  },
  {
    id: "playlist_list",
    cluster: "playlists",
    sort: "set",
    lock: "source",
    short: "PlaylistList",
    label: "PlaylistList",
    key: '["playlists","list"]',
    note: "infinite · upsert PlaylistById · persist",
  },
  {
    id: "playlist_byid",
    cluster: "playlists",
    sort: "unit",
    lock: "source",
    short: "PlaylistById",
    label: "PlaylistById",
    key: '["playlists","byId",id]',
    note: "единица. не гидратит весь PlaylistList",
  },
  {
    id: "sku_ids",
    cluster: "playlists",
    sort: "seq",
    lock: "formula",
    short: "TrackSkuIds",
    label: "TrackSkuIds",
    key: "playlist.skuIds",
    note: "seq: порядок состава на сущности, 1-к-1 с треками. карта lookup — TrackBySku, не приоритет в мешке",
  },
  {
    id: "facet_artists",
    cluster: "filters",
    sort: "set",
    lock: "source",
    short: "FilterArtists",
    label: "FilterArtists",
    key: '["track-filters","artists"]',
    note: "канон списка исполнителей. не каждый артист — строка",
  },
  {
    id: "facet_genres",
    cluster: "filters",
    sort: "set",
    lock: "source",
    short: "FilterGenres",
    label: "FilterGenres",
    key: '["track-filters","genres"]',
    note: "канон списка жанров",
  },
  {
    id: "facet_artists_pot",
    cluster: "filters",
    sort: "set",
    lock: "formula",
    short: "FilterArtistsPotential",
    label: "FilterArtistsPotential",
    key: '["track-filters","artists","potential"]',
    note: "скрейп из TrackById. не канон kind",
  },
  {
    id: "facet_genres_pot",
    cluster: "filters",
    sort: "set",
    lock: "formula",
    short: "FilterGenresPotential",
    label: "FilterGenresPotential",
    key: '["track-filters","genres","potential"]',
    note: "скрейп из TrackById",
  },
  {
    id: "favorite_ids",
    cluster: "favorites",
    sort: "set",
    lock: "source",
    short: "FavoriteIds",
    label: "FavoriteIds",
    key: '["tracks","favorites",username]',
    note: "личное · не фасет CMS · persist нет · logout",
  },
  {
    id: "my_tracks",
    cluster: "favorites",
    sort: "slice",
    lock: "formula",
    short: "FavoriteTracks",
    label: "FavoriteTracks",
    key: '["tracks","my"]',
    note: "выдача избранного: FavoriteIds + тела TrackById. не TrackList каталога",
  },
  {
    id: "player_queue",
    cluster: "player",
    sort: "set",
    lock: "source",
    short: "PlayerQueue",
    label: "PlayerQueue",
    key: "Zustand",
    note: "не RQ · объект из TrackById",
  },
] as const satisfies readonly {
  id: string;
  cluster: ClusterId;
  sort: PlaceSort;
  lock: PlaceLock;
  short: string;
  label: string;
  key: string;
  note: string;
}[];

export type PlaceId = (typeof places)[number]["id"];

export const edges = [
  {
    id: "e-list-upsert",
    src: "list_canon",
    dst: "track_byid",
    kind: "upsert",
    inTopo: 1,
    note: "страница пишет единицы",
  },
  {
    id: "e-ingest-sku",
    src: "track_byid",
    dst: "by_sku",
    kind: "ingest",
    inTopo: 1,
    note: "карточка → TrackBySku",
  },
  {
    id: "e-ingest-artist",
    src: "track_byid",
    dst: "by_artist",
    kind: "ingest",
    inTopo: 1,
    note: "карточка → TrackByArtist",
  },
  {
    id: "e-ingest-genre",
    src: "track_byid",
    dst: "by_genre",
    kind: "ingest",
    inTopo: 1,
    note: "карточка → TrackByGenre",
  },
  {
    id: "e-pl-upsert",
    src: "playlist_list",
    dst: "playlist_byid",
    kind: "upsert",
    inTopo: 1,
    note: "страница плейлистов пишет единицы",
  },
  {
    id: "e-art-from-track",
    src: "track_byid",
    dst: "facet_artists_pot",
    kind: "ingest",
    inTopo: 1,
    note: "potential исполнителей с новой карточки",
  },
  {
    id: "e-gen-from-track",
    src: "track_byid",
    dst: "facet_genres_pot",
    kind: "ingest",
    inTopo: 1,
    note: "potential жанров с новой карточки",
  },
  {
    id: "e-idx-artist",
    src: "by_artist",
    dst: "seller_ids",
    kind: "peek",
    fold: true,
    inTopo: 0,
    note: "peek↻ ∪ по artists[]. n не меняет правило. не канон списка",
  },
  {
    id: "e-idx-genre",
    src: "by_genre",
    dst: "seller_ids",
    kind: "peek",
    fold: true,
    inTopo: 0,
    note: "peek↻ ∪ по genres[]. тот же peek, что у артистов",
  },
  {
    id: "e-idx-sku",
    src: "by_sku",
    dst: "seller_ids",
    kind: "peek",
    fold: true,
    inTopo: 0,
    note: "peek в карту TrackBySku. порядок не здесь — на TrackSkuIds (seq)",
  },
  {
    id: "e-sku-order",
    src: "sku_ids",
    dst: "seller_ids",
    kind: "peek",
    inTopo: 0,
    note: "seq-состав: ключи и pos. peek тот же род, что у карты",
  },
  {
    id: "e-pl-skus",
    src: "playlist_byid",
    dst: "sku_ids",
    kind: "peek",
    inTopo: 0,
    note: "достать TrackSkuIds[] из PlaylistById",
  },
  {
    id: "e-k-draft",
    src: "seller_ids",
    dst: "list_draft",
    kind: "peek",
    inTopo: 0,
    note: "membership TrackListDraft из TrackIds",
  },
  {
    id: "e-byid-draft",
    src: "track_byid",
    dst: "list_draft",
    kind: "peek",
    inTopo: 0,
    note: "тела строк TrackListDraft из TrackById",
  },
  {
    id: "e-fav-peek",
    src: "favorite_ids",
    dst: "track_byid",
    kind: "peek",
    inTopo: 0,
    note: "тела уже в byId",
  },
  {
    id: "e-my-from-fav",
    src: "favorite_ids",
    dst: "my_tracks",
    kind: "peek",
    inTopo: 0,
    note: "состав выдачи FavoriteTracks",
  },
  {
    id: "e-byid-my",
    src: "track_byid",
    dst: "my_tracks",
    kind: "peek",
    inTopo: 0,
    note: "тела строк FavoriteTracks",
  },
  {
    id: "e-byid-player",
    src: "track_byid",
    dst: "player_queue",
    kind: "peek",
    inTopo: 0,
    note: "объект в очередь из склада",
  },
  {
    id: "e-pl-card",
    src: "playlist_byid",
    dst: "playlist_list",
    kind: "peek",
    inTopo: 0,
    note: "единица не гидратит весь list",
  },
  {
    id: "e-art-params",
    src: "facet_artists",
    dst: "list_canon",
    kind: "params",
    inTopo: 0,
    note: "выбор исполнителей в ключ среза",
  },
  {
    id: "e-gen-params",
    src: "facet_genres",
    dst: "list_canon",
    kind: "params",
    inTopo: 0,
    note: "выбор жанров в ключ среза",
  },
  {
    id: "e-sku-params",
    src: "sku_ids",
    dst: "list_canon",
    kind: "params",
    inTopo: 0,
    note: "состав плейлиста в ключ того же TrackList, что на главной. не peek тел",
  },
  {
    id: "e-list-page",
    src: "list_canon",
    dst: "list_potential",
    kind: "next-page",
    inTopo: 0,
    note: "page 2+ / reload хвост в TrackListPotential, не цикл канона",
  },
  {
    id: "e-list-ph",
    src: "list_canon",
    dst: "list_draft",
    kind: "placeholder",
    inTopo: 0,
    note: "тот же observer: placeholderData TrackList, не peek чужого ключа",
  },
  {
    id: "e-session-fav",
    src: "session",
    dst: "favorite_ids",
    kind: "session",
    inTopo: 0,
    note: "logout сбрасывает личное",
  },
  {
    id: "e-pf-fav",
    src: "favorite_ids",
    dst: "track_byid",
    kind: "prefetch",
    inTopo: 0,
    note: "hover Мои треки: missing byId",
  },
  {
    id: "e-pf-home",
    src: "favorite_ids",
    dst: "list_canon",
    kind: "prefetch",
    inTopo: 0,
    note: "hover Главное, если каталога нет",
  },
  {
    id: "e-pf-back",
    src: "playlist_byid",
    dst: "list_canon",
    kind: "prefetch",
    inTopo: 0,
    note: "hover Назад — канон каталога, не join состава",
  },
] as const satisfies readonly {
  id: string;
  src: PlaceId;
  dst: PlaceId;
  kind: EdgeKind;
  inTopo: 0 | 1;
  note: string;
  fold?: true;
}[];

export type EdgeId = (typeof edges)[number]["id"];

/**
 * История исключений — сопоставить модель, не принять кадры за «всё параллельно».
 * Дополнить, если появится op на одном члене антицепи или kind с другим смыслом у соседа.
 */
export const bagExceptions = [
  "мешок = антицепь: на рельсе ∪/∩ на вилке (out) или сходе (in) — это мешок, не Sequence и не «все боксы параллельны».",
  "kind на ребре мешка (out — до вилки, in — после схода). ∪/∩ на самой вилке или сходе — это мешок. Пока нет op «только у одного члена».",
  "sku: peek тот же; seq×map (TrackSkuIds ведущий, TrackBySku карта). Порядок на сущности seq, восстанавливается после антицепи. Не второй смысл peek и не приоритет в мешке.",
  "fold n на мешке, если peek↻ общий (фасеты). У sku n — обход ключей карты в seq×map, не отдельный род ребра члена.",
  "placeholder — слот того же observer (TrackListDraft = placeholderData TrackList), не peek чужого ключа и не член мешка.",
  "params — ключ среза того же TrackList (артист, жанр, TrackSkuIds). не peek тел и не мешок.",
] as const;

/** Антицепь, не цепь. Не путать с config.steps (Sequence кадров) и не с XOR. */
export type BagShape = "antichain";

export const bags = [
  {
    id: "bag-ingest",
    shape: "antichain",
    dir: "out",
    src: "track_byid",
    op: "cup",
    kind: "ingest",
    members: [
      { place: "by_sku" },
      { place: "by_artist" },
      { place: "by_genre" },
    ] as const,
    note: "мешок out: ingest∪ до вилки на все posting list. порядок записи не важен",
  },
  {
    id: "bag-facet-and",
    shape: "antichain",
    dir: "in",
    dst: "seller_ids",
    op: "cap",
    kind: "peek",
    fold: true,
    members: [{ place: "by_artist" }, { place: "by_genre" }] as const,
    note: "мешок in: сход всех членов, потом peek∩ на мешок → TrackIds",
  },
  {
    id: "bag-facet-or",
    shape: "antichain",
    dir: "in",
    dst: "seller_ids",
    op: "cup",
    kind: "peek",
    fold: true,
    members: [{ place: "by_artist" }] as const,
    note: "тот же peek↻ на мешок, n ключей одной карты. не Sequence",
  },
  {
    id: "bag-sku-slots",
    shape: "antichain",
    dir: "in",
    dst: "seller_ids",
    op: "cup",
    kind: "peek",
    members: [{ place: "sku_ids" }, { place: "by_sku" }] as const,
    note: "мешок peek∪: seq×map после схода. порядок на TrackSkuIds, не на ребре",
  },
  {
    id: "bag-hydrate",
    shape: "antichain",
    dir: "in",
    dst: "list_draft",
    op: "cup",
    kind: "peek",
    members: [{ place: "seller_ids" }, { place: "track_byid" }] as const,
    note: "мешок in: кадр inner подменяет TrackIds. peek∪ после схода → TrackListDraft",
  },
  {
    id: "bag-fav-units",
    shape: "antichain",
    dir: "in",
    dst: "track_byid",
    op: "cup",
    kind: "peek",
    members: [{ place: "favorite_ids" }] as const,
    note: "мешок peek∪ единиц. кадр внутри bag-my",
  },
  {
    id: "bag-my",
    shape: "antichain",
    dir: "in",
    dst: "my_tracks",
    op: "cup",
    kind: "peek",
    members: [{ place: "favorite_ids" }, { place: "track_byid" }] as const,
    note: "мешок in: FavoriteIds ∥ кадр единиц → FavoriteTracks",
  },
] as const;

export type BagId = (typeof bags)[number]["id"];
export type Bag = (typeof bags)[number];

export const configs = [
  {
    id: "home",
    kind: "run",
    title: "1. Главная",
    note: "канон → upsert → мешок ingest (вилка на все posting list). next-page пишет TrackListPotential, не петлю TrackList.",
    steps: [
      { atom: "e-list-upsert" },
      { atom: "bag-ingest" },
      { atom: "e-list-page" },
    ],
  },
  {
    id: "filter-and",
    kind: "run",
    title: "2. Артист ∩ жанр",
    note: "кадр ∩ внутри кадра гидрации ∪. Не «все боксы параллельны»: внутренний мешок раньше. Канон — свой ключ, Draft — его placeholder.",
    steps: [
      { atom: "bag-hydrate", inner: ["bag-facet-and"] },
      { atom: "e-list-ph" },
    ],
  },
  {
    id: "filter-or",
    kind: "run",
    title: "3. Мультиселект фасета",
    note: "кадр peek↻ ∪ одной карты внутри гидрации. Жанры — тот же мешок на TrackByGenre. ∩ фасетов — config 2.",
    steps: [
      { atom: "bag-hydrate", inner: ["bag-facet-or"] },
      { atom: "e-list-ph" },
    ],
  },
  {
    id: "pl-home",
    kind: "run",
    title: "4. Плейлист с главной",
    note: "префикс ingest, потом кадр seq×map. TrackSkuIds — params того же TrackList.",
    steps: [
      { atom: "e-list-upsert" },
      { atom: "bag-ingest" },
      { atom: "e-pl-skus" },
      { atom: "bag-hydrate", inner: ["bag-sku-slots"] },
      { atom: "e-list-ph" },
      { atom: "e-sku-params" },
    ],
  },
  {
    id: "pl-deep",
    kind: "run",
    title: "5. Deep-link плейлист",
    note: "без ingest: тот же кадр состава. TrackSkuIds — params TrackList (embeddedSku).",
    steps: [
      { atom: "playlist_byid" },
      { atom: "e-pl-skus" },
      { atom: "bag-hydrate", inner: ["bag-sku-slots"] },
      { atom: "e-list-ph" },
      { atom: "e-sku-params" },
    ],
  },
  {
    id: "fav",
    kind: "run",
    title: "6. Мои треки",
    note: "кадр единиц внутри мешка FavoriteTracks. prefetch дыр — не член антицепи.",
    steps: [
      { atom: "favorite_ids" },
      { atom: "bag-my", inner: ["bag-fav-units"] },
      { atom: "e-pf-fav" },
    ],
  },
  {
    id: "year",
    kind: "run",
    title: "7. Год",
    note: "ORDER BY на slice после антицепи TrackIds. Клетки membership нет.",
    steps: [{ atom: "bag-hydrate", inner: ["bag-facet-and"] }],
  },
  {
    id: "nav-xor",
    kind: "xor",
    title: "8. Сайдбар XOR",
    note: "Choice, не мешок. в одном жесте одно prefetch.",
    steps: [{ atom: "e-pf-home" }, { atom: "e-pf-fav" }],
  },
] as const;

export type ConfigId = (typeof configs)[number]["id"];
export type ConfigStep = (typeof configs)[number]["steps"][number];

const edgeById = Object.fromEntries(edges.map((edge) => [edge.id, edge]));
const placeIds = new Set(places.map((place) => place.id));

export function bagOf(id: string) {
  return bags.find((bag) => bag.id === id);
}

type BagMemberInst = { t: "place"; id: PlaceId } | { t: "bag"; id: BagId };

export function bagPlaceMembers(bag: Bag) {
  return (bag.members as readonly { place: PlaceId }[]).map(
    (member) => member.place,
  );
}

/** inner-кадр подменяет члена, чей place = dst внутреннего мешка. */
export function bagMembers(
  bag: Bag,
  inner: readonly string[] = [],
): BagMemberInst[] {
  const nested = inner
    .map((id) => bagOf(id))
    .filter((row): row is Bag => Boolean(row));
  return bagPlaceMembers(bag).map((place) => {
    const child = nested.find((row) => "dst" in row && row.dst === place);
    return child
      ? { t: "bag" as const, id: child.id }
      : { t: "place" as const, id: place };
  });
}

export function bagOpMark(bag: Bag) {
  return bag.op === "cap" ? "∩" : "∪";
}

export function bagKindEdges(bag: Bag): string[] {
  const memberPlaces = bagPlaceMembers(bag);
  if (bag.dir === "out") {
    return edges
      .filter(
        (edge) =>
          edge.src === bag.src &&
          edge.kind === bag.kind &&
          memberPlaces.some((place) => place === edge.dst),
      )
      .map((edge) => edge.id);
  }
  return memberPlaces.flatMap((place) =>
    edges
      .filter(
        (edge) =>
          edge.src === place && edge.dst === bag.dst && edge.kind === bag.kind,
      )
      .map((edge) => edge.id),
  );
}

export function atomEdgeIds(
  atomId: string,
  inner: readonly string[] = [],
): string[] {
  const bag = bagOf(atomId);
  if (bag) {
    const own = bagKindEdges(bag);
    const nested = inner.flatMap((id) => atomEdgeIds(id));
    return [...new Set([...own, ...nested])];
  }
  if (atomId in edgeById) {
    return [atomId];
  }
  return [];
}

export function atomPlaceIds(
  atomId: string,
  inner: readonly string[] = [],
): string[] {
  if (placeIds.has(atomId as PlaceId)) {
    return [atomId];
  }
  const bag = bagOf(atomId);
  if (bag) {
    const ports = bag.dir === "out" ? [bag.src] : [bag.dst];
    const members = bagPlaceMembers(bag);
    const nested = inner.flatMap((id) => atomPlaceIds(id));
    return [...new Set([...ports, ...members, ...nested])];
  }
  const edge = edgeById[atomId];
  return edge ? [edge.src, edge.dst] : [];
}

export function clusterBlocks() {
  return clusters
    .map((cluster) => ({
      ...cluster,
      places: places.filter((place) => place.cluster === cluster.id),
    }))
    .filter((block) => block.places.length > 0);
}

export function edgesInCell(src: string, dst: string) {
  return edges.filter((edge) => edge.src === src && edge.dst === dst);
}

export function reverseCell(src: string, dst: string) {
  return { src: dst, dst: src };
}

export function configEdgeIds(configId: string) {
  const config = configs.find((row) => row.id === configId);
  return new Set(
    config?.steps.flatMap((step) =>
      atomEdgeIds(step.atom, "inner" in step ? step.inner : []),
    ) ?? [],
  );
}

export function configPlaceIds(configId: string) {
  const config = configs.find((row) => row.id === configId);
  return new Set(
    config?.steps.flatMap((step) =>
      atomPlaceIds(step.atom, "inner" in step ? step.inner : []),
    ) ?? [],
  );
}

export function configsUsingEdge(edgeId: string) {
  return configs.filter((config) => configEdgeIds(config.id).has(edgeId));
}

export function configsUsingPlace(placeId: string) {
  return configs.filter((config) => configPlaceIds(config.id).has(placeId));
}

export function configsUsingBag(bagId: string) {
  return configs.filter((config) =>
    config.steps.some(
      (step) =>
        step.atom === bagId ||
        ("inner" in step && (step.inner as readonly string[]).includes(bagId)),
    ),
  );
}

export function edgesTouching(placeId: string) {
  return edges.filter((edge) => edge.src === placeId || edge.dst === placeId);
}
