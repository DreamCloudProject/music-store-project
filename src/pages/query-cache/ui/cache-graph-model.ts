/**
 * Инспектор кеша: ячейка (queryKey) ≠ observer экрана ≠ запись (setQueryData).
 * Черновик — слот observer, не соседний ключ. params — часть ключа, не ячейка.
 * TrackIds / TrackSkuIds / TrackListDraft в атлас не входят.
 */

export const cacheLayers = [
  {
    id: "session",
    title: "сессия",
    hint: "не RQ · logout чистит личное",
  },
  {
    id: "source",
    title: "свой ключ",
    hint: "queryFn кладёт в этот queryKey. persist — свойство ячейки, не слой",
  },
  {
    id: "derived",
    title: "только запись",
    hint: "setQueryData · свой fetch слабый или нет",
  },
  {
    id: "ui",
    title: "не RQ",
    hint: "Zustand",
  },
] as const;

export type CacheLayerId = (typeof cacheLayers)[number]["id"];
export type CacheCellId = (typeof cacheCells)[number]["id"];
export type CacheEntityId = (typeof cacheEntities)[number]["id"];
export type PersistAudience = "public" | "private" | "n/a";
export type PersistDocument =
  | "stable"
  | "slice"
  | "incomplete"
  | "derived"
  | "personal"
  | "none";
export type PersistRank = "полуканон" | "нет";
export type FetchKind = "query" | "infinite" | "paginated" | "local" | "none";

export const cacheCells = [
  {
    id: "session",
    layer: "session",
    short: "Session",
    key: "сессия",
    audience: "n/a",
    document: "none",
    persistOwn: false,
    persistRank: "нет",
    persistWhy: "не RQ-ключ. logout снимает всё, включая persist-снимок.",
    fetchKind: "none",
    fetchOwn: false,
    fetchWhy: "не query. канона сети нет.",
    stale: "—",
    gc: "logout",
    note: "не ячейка RQ. queryClient.clear() при выходе.",
  },
  {
    id: "list",
    layer: "source",
    short: "TrackList",
    key: '["tracks","list",params]',
    audience: "public",
    document: "slice",
    persistOwn: true,
    persistRank: "полуканон",
    persistSlice: "empty-params",
    persistWhy:
      "публичный каталог (тот же в ЛК). persist только identity без params; срезы search/artist/genre/playlist — view, не документ.",
    fetchKind: "infinite",
    fetchOwn: true,
    fetchWhy:
      "неизвестная длина, скролл «ещё», канон ключа = page 1. не paginated: в UI нет номера страницы, refetch page N не заменяет выдачу — хвост в potential.",
    stale: "30m",
    gc: "30m",
    note: "семья срезов. канон — page 1 сети. params в ключе, не отдельная ячейка.",
  },
  {
    id: "byid",
    layer: "source",
    short: "TrackById",
    key: '["tracks","byId",id]',
    audience: "public",
    document: "stable",
    persistOwn: true,
    persistRank: "полуканон",
    persistWhy:
      "публичная единица. в ЛК тела избранного — те же карточки, не личный снимок.",
    fetchKind: "none",
    fetchOwn: false,
    fetchWhy: "нет GET своего ключа. тело кладут страница list и дыры «моих».",
    stale: "как список",
    gc: "30m",
    note: "семья единиц. сеть или upsert со страницы списка.",
  },
  {
    id: "playlist-list",
    layer: "source",
    short: "PlaylistList",
    key: '["playlists","list"]',
    audience: "public",
    document: "stable",
    persistOwn: true,
    persistRank: "полуканон",
    persistWhy: "публичный CMS list. тот же в ЛК. снимок своего ключа.",
    fetchKind: "infinite",
    fetchOwn: true,
    fetchWhy:
      "сайдбар/карусель, limit 5, догрузка у края. не ordinary: набор не один ответ. не paginated: нет «страница N».",
    stale: "30m",
    gc: "30m",
    note: "infinite. upsert единиц, не гидратация list из одной карточки.",
  },
  {
    id: "playlist-byid",
    layer: "source",
    short: "PlaylistById",
    key: '["playlists","byId",id]',
    audience: "public",
    document: "stable",
    persistOwn: true,
    persistRank: "полуканон",
    persistWhy: "публичная единица CMS. persist своего ключа, не чтение list.",
    fetchKind: "query",
    fetchOwn: true,
    fetchWhy:
      "одна единица по id. ordinary. upsert со списка — доп. путь, не замена GET.",
    stale: "30m",
    gc: "30m",
    note: "в skuIds — состав. это params TrackList, не posting list.",
  },
  {
    id: "filter-artists",
    layer: "source",
    short: "FilterArtists",
    key: '["track-filters","artists"]',
    audience: "public",
    document: "stable",
    persistOwn: true,
    persistRank: "полуканон",
    persistWhy: "публичный kind CMS. тот же список в ЛК.",
    fetchKind: "infinite",
    fetchOwn: true,
    fetchWhy:
      "попап со скроллом, CMS page limit 5. не ordinary: kind длинный. не paginated: нет номера.",
    stale: "30m",
    gc: "30m",
    note: "канон kind. выбор — params среза TrackList.",
  },
  {
    id: "filter-genres",
    layer: "source",
    short: "FilterGenres",
    key: '["track-filters","genres"]',
    audience: "public",
    document: "stable",
    persistOwn: true,
    persistRank: "полуканон",
    persistWhy: "публичный kind CMS. тот же список в ЛК.",
    fetchKind: "infinite",
    fetchOwn: true,
    fetchWhy:
      "попап со скроллом, CMS page limit 5. не ordinary: kind длинный. не paginated: нет номера.",
    stale: "30m",
    gc: "30m",
    note: "канон kind. выбор — params среза TrackList.",
  },
  {
    id: "favorites",
    layer: "source",
    short: "FavoriteIds",
    key: '["tracks","favorites",username]',
    audience: "private",
    document: "personal",
    persistOwn: false,
    persistRank: "нет",
    persistWhy:
      "приватные ids, ключ с username. persist на диск = чужой ЛК после logout.",
    fetchKind: "query",
    fetchOwn: true,
    fetchWhy:
      "полный набор ids, маленький. ordinary. optimistic toggle — мутация, не тип GET.",
    stale: "5m",
    gc: "до clear",
    note: "личное. observer без username выключен.",
  },
  {
    id: "indexes",
    layer: "derived",
    short: "TrackIndexes",
    key: '["tracks","indexes"]',
    audience: "public",
    document: "derived",
    persistOwn: true,
    persistRank: "полуканон",
    persistWhy:
      "публичная карта публичных единиц. свой ключ пишется в persist; полнота сверяется с TrackById.",
    fetchKind: "local",
    fetchOwn: false,
    fetchWhy:
      "queryFn не CMS: сверка posting с единицами. канон карты — допись с карточки list и скан byId.",
    stale: "∞",
    gc: "30m",
    note: "одна ячейка, поля bySku / byArtist / byGenre. не три ключа.",
  },
  {
    id: "potential",
    layer: "derived",
    short: "TrackListPotential",
    key: '["tracks","potential"]',
    audience: "public",
    document: "incomplete",
    persistOwn: false,
    persistRank: "нет",
    persistWhy:
      "данные публичные, документ нет: хвост page 2+ / reload. RAM, не dehydrate.",
    fetchKind: "local",
    fetchOwn: false,
    fetchWhy:
      "нет сети. id[]: хвост list / сироты refetch; каталог снимает id, не-каталог добавляет.",
    stale: "∞ / RAM",
    gc: "30m",
    note: "хвост page 2+ / reload. не цикл канона TrackList.",
  },
  {
    id: "filter-artists-pot",
    layer: "derived",
    short: "FilterArtistsPotential",
    key: '["track-filters","artists","potential"]',
    audience: "public",
    document: "incomplete",
    persistOwn: false,
    persistRank: "нет",
    persistWhy: "скрейп, не документ kind. kind persist отдельно.",
    fetchKind: "local",
    fetchOwn: false,
    fetchWhy:
      "нет сети. артист с карточки list / скан byId, если value ещё нет в kind.",
    stale: "∞ / RAM",
    gc: "30m",
    note: "скрейп с карточки. не канон kind.",
  },
  {
    id: "filter-genres-pot",
    layer: "derived",
    short: "FilterGenresPotential",
    key: '["track-filters","genres","potential"]',
    audience: "public",
    document: "incomplete",
    persistOwn: false,
    persistRank: "нет",
    persistWhy: "скрейп, не документ kind. kind persist отдельно.",
    fetchKind: "local",
    fetchOwn: false,
    fetchWhy:
      "нет сети. жанр с карточки list / скан byId, если value ещё нет в kind.",
    stale: "∞ / RAM",
    gc: "30m",
    note: "скрейп с карточки. не канон kind.",
  },
  {
    id: "my",
    layer: "derived",
    short: "FavoriteTracks",
    key: '["tracks","my"]',
    audience: "private",
    document: "personal",
    persistOwn: false,
    persistRank: "нет",
    persistWhy:
      "дыры личного списка. тела, если публичные, живут в TrackById, не в этом ключе.",
    fetchKind: "query",
    fetchOwn: true,
    fetchWhy:
      "ordinary batch missing ids, не каталог. экран не читает этот ключ как таблицу — в конусе тянет FavoriteIds + byId.",
    stale: "5m",
    gc: "30m",
    note: "fetch только missing byId. выдача экрана — FavoriteIds + byId, не этот ключ как таблица.",
  },
  {
    id: "player",
    layer: "ui",
    short: "PlayerQueue",
    key: "Zustand",
    audience: "n/a",
    document: "none",
    persistOwn: false,
    persistRank: "нет",
    persistWhy:
      "не RQ. объект тянется из TrackById (чужой ключ), не persist очереди.",
    fetchKind: "none",
    fetchOwn: false,
    fetchWhy: "не RQ. объект из TrackById / строки — в конусе.",
    stale: "—",
    gc: "сессия",
    note: "не RQ. объект из byId / строки таблицы.",
  },
] as const satisfies readonly {
  id: string;
  layer: CacheLayerId;
  short: string;
  key: string;
  audience: PersistAudience;
  document: PersistDocument;
  persistOwn: boolean;
  persistRank: PersistRank;
  persistSlice?: "empty-params";
  persistWhy: string;
  fetchKind: FetchKind;
  fetchOwn: boolean;
  fetchWhy: string;
  stale: string;
  gc: string;
  note: string;
}[];

/** Семья queryKey одной предметной сущности. Слои — внутри, не вместо. */
export const cacheEntities = [
  {
    id: "session",
    title: "Сессия",
    hint: "не RQ · logout чистит личное",
    cells: ["session"],
    roles: { session: "сессия" },
    gap: null,
  },
  {
    id: "track",
    title: "Трек",
    hint: "множество / срезы · единица · индексы · потенциал",
    cells: ["list", "byid", "indexes", "potential"],
    roles: {
      list: "множество / срезы",
      byid: "единица",
      indexes: "срезы",
      potential: "потенциал",
    },
    gap: null,
  },
  {
    id: "playlist",
    title: "Плейлист",
    hint: "множество · единица · потенциал не заведён",
    cells: ["playlist-list", "playlist-byid"],
    roles: {
      "playlist-list": "множество",
      "playlist-byid": "единица",
    },
    gap: "потенциал — нет ключа: reload режет хвост на ячейке list",
  },
  {
    id: "filter-artists",
    title: "Фасет · артист",
    hint: "множество kind · потенциал",
    cells: ["filter-artists", "filter-artists-pot"],
    roles: {
      "filter-artists": "множество",
      "filter-artists-pot": "потенциал",
    },
    gap: "нет единицы по id",
  },
  {
    id: "filter-genres",
    title: "Фасет · жанр",
    hint: "множество kind · потенциал",
    cells: ["filter-genres", "filter-genres-pot"],
    roles: {
      "filter-genres": "множество",
      "filter-genres-pot": "потенциал",
    },
    gap: "нет единицы по id",
  },
  {
    id: "favorites",
    title: "Избранное",
    hint: "множество ids · дыры тел",
    cells: ["favorites", "my"],
    roles: {
      favorites: "множество",
      my: "дыры / hydrate",
    },
    gap: "единица — чужая: TrackById",
  },
  {
    id: "player",
    title: "Плеер",
    hint: "не RQ · очередь",
    cells: ["player"],
    roles: { player: "очередь" },
    gap: "единица — чужая: TrackById",
  },
] as const satisfies readonly {
  id: string;
  title: string;
  hint: string;
  cells: readonly CacheCellId[];
  roles: Partial<Record<CacheCellId, string>>;
  gap: string | null;
}[];

export const cacheNotCells = [
  "TrackListDraft — слот placeholderData observer TrackList, не ключ",
  "TrackIds — локальный id[] в рецепте pull, не queryKey",
  "TrackSkuIds — поле PlaylistById и params ключа списка, не posting list",
] as const;

export const cacheObservers = [
  {
    id: "obs-list",
    cell: "list",
    screen: "TracksPage",
    recipe:
      "черновик: posting indexes → TrackIds → гидратация byId (∩ фасетов / seq sku). канон: page сети. ∩ не заменяет page 1.",
    draft: "TrackListDraft: гидратация TrackIds × ById (не каталог)",
    unsub: "смена params = другой срез семьи; уход со страницы; gc 30m",
    inflight: "канон этого ключа ≤ 1",
  },
  {
    id: "obs-indexes",
    cell: "indexes",
    screen: "TracksPage (рядом с list)",
    recipe: "queryFn: дособрать posting из byId, не CMS.",
    draft: null,
    unsub: "вместе с TracksPage",
    inflight: "не сеть",
  },
  {
    id: "obs-potential",
    cell: "potential",
    screen: "TracksPage хвост",
    recipe: "id[] → тела byId → filterTracksForUi(params экрана)",
    draft: null,
    unsub: "вместе с TracksPage",
    inflight: "нет своего fetch страницы",
  },
  {
    id: "obs-playlist-list",
    cell: "playlist-list",
    screen: "сайдбар",
    recipe: "infinite list. канон сети / persist.",
    draft: null,
    unsub: "студия смонтирована",
    inflight: "≤ 1 на ключ",
  },
  {
    id: "obs-playlist-byid",
    cell: "playlist-byid",
    screen: "роут /playlist/$id",
    recipe: "единица. skuIds читает list как params, не как peek тел.",
    draft: null,
    unsub: "уход с роута / другой id",
    inflight: "≤ 1 на id",
  },
  {
    id: "obs-filters",
    cell: "filter-artists",
    screen: "панель фильтров",
    recipe: "канон kind. potential — соседняя ячейка, не этот ключ.",
    draft: null,
    unsub: "студия",
    inflight: "≤ 1",
  },
  {
    id: "obs-filters-gen",
    cell: "filter-genres",
    screen: "панель фильтров",
    recipe: "канон kind. potential — соседняя ячейка, не этот ключ.",
    draft: null,
    unsub: "студия",
    inflight: "≤ 1",
  },
  {
    id: "obs-favorites",
    cell: "favorites",
    screen: "сердца / Мои треки",
    recipe: "enabled только с username. optimistic toggle пишет сюда.",
    draft: null,
    unsub: "logout → clear, observer без сессии выключен",
    inflight: "toggle mutation",
  },
  {
    id: "obs-my",
    cell: "my",
    screen: "Мои треки",
    recipe:
      "экран тянет FavoriteIds + byId. эта ячейка — только дыры: GET missing → тела byId.",
    draft: "строки без тела: шиммер, не выдумывать из индекса",
    unsub: "уход с /my-tracks",
    inflight: "один hydrate missing",
  },
] as const satisfies readonly {
  id: string;
  cell: CacheCellId;
  screen: string;
  recipe: string;
  draft: string | null;
  unsub: string;
  inflight: string;
}[];

/**
 * Ребро: from → to. write = setQueryData в to; read = observer to читает from.
 * Хелпер в коде может закрыть несколько рёбер — в инспекторе каждое ребро отдельно.
 */
export const cacheLinks = [
  {
    id: "list-byid-body",
    from: "list",
    to: "byid",
    dir: "write",
    rank: "канон",
    what: "карточка страницы → тело единицы",
  },
  {
    id: "list-indexes-post",
    from: "list",
    to: "indexes",
    dir: "write",
    rank: "запись",
    what: "дописать bySku / byArtist / byGenre с карточки",
  },
  {
    id: "list-potential-tail",
    from: "list",
    to: "potential",
    dir: "write",
    rank: "запись",
    what: "хвост page 2+ и сироты refetch → id[] · свой list режется до page 1 на ячейке",
  },
  {
    id: "list-potential-sync",
    from: "list",
    to: "potential",
    dir: "write",
    rank: "запись",
    what: "каталог: снять id из хвоста · не в каталоге: добавить id",
  },
  {
    id: "list-art-pot",
    from: "list",
    to: "filter-artists-pot",
    dir: "write",
    rank: "запись",
    what: "артист карточки → potential, если value ещё нет в kind",
  },
  {
    id: "list-gen-pot",
    from: "list",
    to: "filter-genres-pot",
    dir: "write",
    rank: "запись",
    what: "жанр карточки → potential, если value ещё нет в kind",
  },
  {
    id: "byid-art-pot",
    from: "byid",
    to: "filter-artists-pot",
    dir: "write",
    rank: "запись",
    what: "скан всех единиц в кеше → артист potential, если нет в kind",
  },
  {
    id: "byid-gen-pot",
    from: "byid",
    to: "filter-genres-pot",
    dir: "write",
    rank: "запись",
    what: "скан всех единиц в кеше → жанр potential, если нет в kind",
  },
  {
    id: "pl-list-byid",
    from: "playlist-list",
    to: "playlist-byid",
    dir: "write",
    rank: "канон",
    what: "карточка страницы → тело единицы",
  },
  {
    id: "kind-art-trim",
    from: "filter-artists",
    to: "filter-artists-pot",
    dir: "write",
    rank: "запись",
    what: "page kind вычитает value, уже попавшие в канон",
  },
  {
    id: "kind-gen-trim",
    from: "filter-genres",
    to: "filter-genres-pot",
    dir: "write",
    rank: "запись",
    what: "page kind вычитает value, уже попавшие в канон",
  },
  {
    id: "my-byid-holes",
    from: "my",
    to: "byid",
    dir: "write",
    rank: "канон",
    what: "missing ids → тела единиц · свой my — ответ GET на ячейке",
  },
  {
    id: "session-fav-clear",
    from: "session",
    to: "favorites",
    dir: "write",
    rank: "сброс",
    what: "logout снимает личный ключ (clear всего клиента)",
  },
  {
    id: "indexes-list-draft",
    from: "indexes",
    to: "list",
    dir: "read",
    rank: "черновик",
    what: "posting byArtist / byGenre / bySku → TrackIds (не ключ)",
  },
  {
    id: "byid-list-draft",
    from: "byid",
    to: "list",
    dir: "read",
    rank: "черновик",
    what: "гидратация TrackIds × TrackById → TrackListDraft (не каталог)",
  },
  {
    id: "byid-indexes-scan",
    from: "byid",
    to: "indexes",
    dir: "read",
    rank: "сверка",
    what: "полный скан единиц, если posting отстал от byId",
  },
  {
    id: "byid-potential-bodies",
    from: "byid",
    to: "potential",
    dir: "read",
    rank: "тянет",
    what: "id[] хвоста → тела для UI",
  },
  {
    id: "byid-my-rows",
    from: "byid",
    to: "my",
    dir: "read",
    rank: "экран",
    what: "тела строк · экран не читает ключ my как таблицу",
  },
  {
    id: "fav-my-ids",
    from: "favorites",
    to: "my",
    dir: "read",
    rank: "экран",
    what: "состав ids выдачи",
  },
  {
    id: "byid-player",
    from: "byid",
    to: "player",
    dir: "read",
    rank: "тянет",
    what: "объект очереди / строка таблицы",
  },
] as const satisfies readonly {
  id: string;
  from: CacheCellId;
  to: CacheCellId;
  dir: "write" | "read";
  rank: string;
  what: string;
}[];

export type CacheLink = (typeof cacheLinks)[number];

export {
  cacheDraftExamples,
  draftExamplesOf,
  exampleOfLink,
} from "../ui/cache-draft-examples";
export type {
  CacheDraftExample,
  CacheExampleField,
  CacheExampleNode,
  CacheExampleStatus,
  CacheExampleValue,
} from "../ui/cache-draft-examples";

export const cacheParamsFrom: Partial<
  Record<CacheCellId, readonly { cell: CacheCellId; field: string }[]>
> = {
  list: [
    { cell: "filter-artists", field: "artists" },
    { cell: "filter-genres", field: "genres" },
    { cell: "playlist-byid", field: "skuIds" },
  ],
};

export const cacheWriteWhy: Record<CacheCellId, string> = {
  session:
    "clear всех ключей, не setQueryData в чужой слот. не fan-out канона.",
  list: "queryFn кладёт page в свой ключ. чужие ключи: тело единицы, posting, id потенциала, скрейп фасетов. reload режет свой infinite до page 1 на ячейке.",
  byid: "нет своего GET. слот наполняют list (карточка) и my (дыры). скан единиц пишет kind-potential.",
  "playlist-list": "queryFn → свой list. карточка страницы → тело единицы.",
  "playlist-byid":
    "queryFn → свой byId. карточка list — доп. путь, не замена GET.",
  "filter-artists": "queryFn → свой kind. page вычитает value из potential.",
  "filter-genres": "queryFn → свой kind. page вычитает value из potential.",
  favorites: "queryFn и optimistic → свой ключ. чужих setQueryData нет.",
  indexes: "сама не пишет чужие. posting дописывает list; сверка — скан byId.",
  potential: "сама не пишет чужие. id кладёт list; тела для UI читает из byId.",
  "filter-artists-pot":
    "сама не пишет чужие. слот: карточка list, скан byId, вычет kind.",
  "filter-genres-pot":
    "сама не пишет чужие. слот: карточка list, скан byId, вычет kind.",
  my: "queryFn → свой my. missing тела → TrackById. экран читает FavoriteIds + byId.",
  player: "не RQ. очередь не setQueryData.",
};

export const cachePersistVia = {
  indexes: "byid",
} as const satisfies Partial<Record<CacheCellId, CacheCellId>>;

export function persistViaOf(id: CacheCellId): CacheCellId | undefined {
  return (cachePersistVia as Partial<Record<CacheCellId, CacheCellId>>)[id];
}

export const persistAudienceLabel: Record<PersistAudience, string> = {
  public: "публичные, те же в ЛК",
  private: "приватные",
  "n/a": "не данные RQ",
};

export const persistDocumentLabel: Record<PersistDocument, string> = {
  stable: "стабильный документ",
  slice: "срез / view ключа",
  incomplete: "хвост / incomplete",
  derived: "карта от единиц",
  personal: "личное",
  none: "нет документа",
};

export const persistCriterion = {
  id: "persist",
  title: "Persist",
  capability:
    "TanStack Query: PersistQueryClient dehydrate по queryKey. Devtools показывают, что лежит в cache.",
  rut: "isPublicPersistQuery в main.tsx — что из cache писать на диск.",
  checks: [
    {
      id: "audience",
      title: "аудитория",
      body: "Публичные данные остаются публичными внутри ЛК: каталог, CMS-плейлисты, фасеты, карточки треков. Приватные привязаны к username или сессии: избранное, очередь, hydrate «моих».",
    },
    {
      id: "document",
      title: "документ ключа",
      body: "Persist — снимок своего queryKey, если ключ — стабильный публичный документ (пустой каталог, единица, kind). Не persist: срез с params, хвост potential, join избранного. Канон сети при этом не заменяется: persist = полуканон, пока refetch не подтвердил.",
    },
    {
      id: "own-vs-via",
      title: "свой ключ vs чужой",
      body: "Свой persist не рисуется уликой в конусе: значение уже в ячейке. Если ячейка оживает от другой — отдельное чтение со ссылкой (Indexes/Player/FavoriteTracks ← TrackById).",
    },
  ],
  ranks: [
    {
      id: "канон",
      body: "живая сеть своего ключа (page 1 / fetch единицы). не persist.",
    },
    {
      id: "полуканон",
      body: "снимок своего persist-ключа после hydrate. stale, слабее свежей сети, сильнее пустого слота.",
    },
    {
      id: "неканон",
      body: "нет persist, RAM, черновик observer, чужой ключ без dehydrate этой ячейки.",
    },
  ],
  predict: [
    "PlaylistsPotential — как TrackListPotential: публичные id, документ incomplete → RAM, не persist.",
    "Новый CMS list/unit без username → persist своего ключа, полуканон.",
    "Новый ключ с username / сессией → нет persist, clear на logout.",
    "Срез TrackList с params по-прежнему view: не расширять dehydrate на все params.",
    "Indexes: persist своей карты оставить; completeness сверять с TrackById.",
  ],
} as const;

export const fetchKindLabel: Record<FetchKind, string> = {
  query: "обычный",
  infinite: "infinite",
  paginated: "paginated",
  local: "без сети",
  none: "нет",
};

export const fetchCriterion = {
  id: "fetch",
  title: "Канон чтения",
  capability:
    "TanStack Query: useQuery / useInfiniteQuery, queryFn, pageParam. Devtools: тип observer и fetch.",
  rut: "свой queryFn на ячейке. в конус — только если канон приходит не своим GET.",
  checks: [
    {
      id: "own",
      title: "свой запрос",
      body: "Канон слота — ответ queryFn этого queryKey. На ячейке: тип (обычный / infinite / paginated) и почему. В конусе «канон: сеть» не дублируем.",
    },
    {
      id: "kind",
      title: "тип запроса",
      body: "ordinary — единица или маленький полный набор. infinite — неизвестная длина, скролл «ещё», канон ключа = page 1. paginated (номер страницы) не выбран: в UI нет page N, refetch одной страницы не должен выкидывать хвост без potential.",
    },
    {
      id: "odd",
      title: "нестандартный путь",
      body: "Канон пишет другая ячейка, local rebuild, RAM, Zustand. Тогда чтение остаётся в конусе со ссылкой.",
    },
  ],
  ranks: [
    {
      id: "обычный",
      body: "useQuery, один ответ. PlaylistById, FavoriteIds, FavoriteTracks (дыры).",
    },
    {
      id: "infinite",
      body: "useInfiniteQuery + getNextPageParam. TrackList, PlaylistList, Filter*.",
    },
    {
      id: "paginated",
      body: "не используем. нет UI номера; хвост infinite + potential, не replace page.",
    },
  ],
  predict: [
    "PlaylistsPotential — без сети, как TrackListPotential: local / запись из list.",
    "Новый CMS list со скроллом — infinite, канон page 1, не paginated.",
    "Новая единица по id — ordinary GET своего ключа; upsert со списка — доп. путь в конусе.",
    "Не заводить GET TrackById на каждую строку, пока тела кладут list и дыры «моих». Prefetch hover missing — тогда ordinary на том же ключе.",
  ],
} as const;

export const writeCriterion = {
  id: "write",
  title: "Нестандартная запись",
  capability:
    "TanStack Query: успешный queryFn сам кладёт data в этот queryKey. setQueryData в другой ключ — уже надстройка.",
  rut: "свой слот на ячейке. в конус вниз — только fan-out в чужие ключи и почему.",
  checks: [
    {
      id: "own-slot",
      title: "свой слот",
      body: "Ответ GET/infinite — запись в этот queryKey. Не рисуем «fetchTracksPage → TrackList». Reload, который режет свой infinite до page 1, тоже свой ключ: на ячейке, не конус.",
    },
    {
      id: "fanout",
      title: "fan-out",
      body: "Тот же тик может писать несколько чужих ключей. Инспектор — по ребру: что кладём и куда. Имя хелпера в коде не рисуем.",
    },
    {
      id: "incoming",
      title: "слот без своего GET",
      body: "TrackById, indexes, potential получают канон чужими рёбрами записи. На цели — слот ←, на источнике — пишет →. Одно ребро, два конца.",
    },
  ],
  ranks: [
    {
      id: "свой слот",
      body: "queryFn → этот ключ. на ячейке рядом с типом GET.",
    },
    {
      id: "fan-out",
      body: "setQueryData в чужой ключ. конус вниз.",
    },
    {
      id: "нет записи",
      body: "ячейка никуда не пишет (сток, Zustand, session clear).",
    },
  ],
  predict: [
    "PlaylistsPotential — хвост id с PlaylistList, не GET potential.",
    "Новый CMS list → upsert единиц в том же тике, как PlaylistList / TrackList.",
    "Не писать канон list из единицы (нет list из PlaylistById).",
    "Mutation избранного остаётся в своём ключе; не fan-out в TrackList.",
  ],
} as const;

export function persistCaption(cell: (typeof cacheCells)[number]) {
  if (!cell.persistOwn) return "нет";
  if ("persistSlice" in cell && cell.persistSlice === "empty-params") {
    return "да · пустые params";
  }
  return "да";
}

export function cacheCell(id: CacheCellId) {
  return cacheCells.find((row) => row.id === id);
}

/** Роль ячейки в сущности без прямого индексирования union-объектов. */
export function entityRole(entityId: CacheEntityId, cellId: CacheCellId) {
  const entity = cacheEntities.find((row) => row.id === entityId);
  if (!entity) {
    return undefined;
  }
  return (entity.roles as Partial<Record<CacheCellId, string>>)[cellId];
}

export function observersOf(id: CacheCellId) {
  return cacheObservers.filter((row) => row.cell === id);
}

export function writeFanoutOf(id: CacheCellId) {
  const seen = new Set<string>();
  return cacheLinks.flatMap((row) => {
    if (row.dir !== "write" || row.from !== id) return [];
    if (seen.has(row.to)) return [];
    seen.add(row.to);
    return [row.to];
  });
}

export function entityOf(id: CacheCellId) {
  return cacheEntities.find((row) =>
    (row.cells as readonly CacheCellId[]).includes(id),
  );
}

export function sameEntity(a: CacheCellId, b: CacheCellId) {
  const left = entityOf(a);
  const right = entityOf(b);
  return Boolean(left && right && left.id === right.id);
}

export function linksSplit(pick: CacheCellId) {
  const bucket = (): { intra: CacheLink[]; cross: CacheLink[] } => ({
    intra: [],
    cross: [],
  });
  const acc = {
    fill: bucket(),
    peek: bucket(),
    fanout: bucket(),
    peeked: bucket(),
  };
  const put = (side: keyof typeof acc, link: CacheLink) => {
    const other = link.from === pick ? link.to : link.from;
    acc[side][sameEntity(pick, other) ? "intra" : "cross"].push(link);
  };
  for (const link of cacheLinks) {
    if (link.dir === "write" && link.to === pick) put("fill", link);
    if (link.dir === "read" && link.to === pick) put("peek", link);
    if (link.dir === "write" && link.from === pick) put("fanout", link);
    if (link.dir === "read" && link.from === pick) put("peeked", link);
  }
  return acc;
}
