import { cn } from "@/shared/lib";

type PomsetLayer =
  | { type: "seq"; label: string }
  | { type: "antichain"; op: "∩" | "∪"; items: readonly string[] }
  | { type: "conflict"; items: readonly string[] };

const pomsetScenarios = [
  {
    id: "home",
    title: "1. Главная, пустой каталог",
    what: "Скролл страниц. Наполняет TrackById и posting list TrackBySku / TrackByArtist / TrackByGenre.",
    layers: [
      { type: "seq", label: "канон TrackList page 1" },
      {
        type: "seq",
        label:
          "rememberTrack: TrackById + TrackBySku / TrackByArtist / TrackByGenre",
      },
      { type: "seq", label: "page 2+ → TrackListPotential (ключ potential)" },
    ] as const satisfies readonly PomsetLayer[],
    antichain: "нет — страницы упорядочены",
    verdict: "цепь ingest. Не дерево. Три 1-level пишутся с карточки.",
    shape: "chain",
  },
  {
    id: "filter-and",
    title: "2. Исполнитель и жанр вместе",
    what: "AND фасетов. Кадр ∩ внутри кадра гидрации ∪ — не все боксы параллельны.",
    layers: [
      { type: "seq", label: "префикс: ingest каталога (если был)" },
      {
        type: "antichain",
        op: "∩",
        items: ["кадр: TrackByArtist", "TrackByGenre"],
      },
      {
        type: "antichain",
        op: "∪",
        items: ["кадр ∩ → TrackIds", "TrackById"],
      },
      {
        type: "seq",
        label: "TrackListDraft = placeholderData TrackList, не peek",
      },
    ] as const satisfies readonly PomsetLayer[],
    antichain: "внутри кадра ∩ коммутативно; кадр ∩ happens-before гидрации",
    verdict: "кадр ∩ внутри кадра ∪. Не композит (artist, genre).",
    shape: "antichain",
  },
  {
    id: "filter-or",
    title: "3. Мультиселект фасета",
    what: "OR внутри одной карты: peek↻ ∪ по списку ключей, n любой. Жанры — то же.",
    layers: [
      { type: "seq", label: "peek↻ TrackByArtist по artists[] → ∪ в TrackIds" },
      { type: "seq", label: "то же peek↻ TrackByGenre, если genres[] непуст" },
      {
        type: "antichain",
        op: "∩",
        items: ["TrackIds_art", "TrackIds_gen"],
      },
      {
        type: "seq",
        label: "placeholderData того же observer, не peek канона",
      },
    ] as const satisfies readonly PomsetLayer[],
    antichain: "∪ внутри фасета (fold n), ∩ между фасетами",
    verdict:
      "не разворачивать n в n мест. Жанровый OR — тот же peek↻, не отдельный таб.",
    shape: "antichain",
  },
  {
    id: "pl-home",
    title: "4. Плейлист с главной",
    what: "Толстый префикс ingest, потом состав TrackSkuIds ∩ TrackBySku. Порядок состава — не ∩ фасетов.",
    layers: [
      {
        type: "seq",
        label: "префикс: TrackList upsert TrackById → ingest трёх posting list",
      },
      {
        type: "seq",
        label:
          "TrackSkuIds seq × TrackBySku карта — peek мешка, порядок на сущности",
      },
      {
        type: "antichain",
        op: "∪",
        items: ["TrackBySku[s1]", "TrackBySku[s2]", "…"],
      },
      {
        type: "seq",
        label: "TrackSkuIds params того же TrackList (embeddedSku)",
      },
    ] as const satisfies readonly PomsetLayer[],
    antichain:
      "lookup TrackBySku независимы (∪ слотов); порядок — массив TrackSkuIds",
    verdict:
      "цепь порядка + антицепь lookup. TrackSkuIds уже «дерево сценария».",
    shape: "chain",
  },
  {
    id: "pl-deep",
    title: "5. Deep-link /playlist/$id",
    what: "Без ingest каталога: тот же мешок состава, TrackBySku может быть тонким.",
    layers: [
      { type: "seq", label: "PlaylistById (fetch или пусто)" },
      { type: "seq", label: "TrackSkuIds[]" },
      {
        type: "antichain",
        op: "∪",
        items: ["TrackBySku[s] из persist", "дыры skip"],
      },
      {
        type: "seq",
        label: "тонкий TrackListDraft = placeholderData TrackList search",
      },
      {
        type: "seq",
        label: "TrackSkuIds params того же TrackList (embeddedSku)",
      },
    ] as const satisfies readonly PomsetLayer[],
    antichain: "те же lookup, меньше попаданий",
    verdict: "не новое дерево. Тот же join, короче префикс pomset.",
    shape: "chain",
  },
  {
    id: "fav",
    title: "6. Мои треки",
    what: "FavoriteIds уже на Главной. Тела — параллельные TrackById.",
    layers: [
      { type: "seq", label: "FavoriteIds (часто уже в RAM)" },
      {
        type: "antichain",
        op: "∪",
        items: ["TrackById[id1]", "TrackById[id2]", "…"],
      },
      { type: "seq", label: "дыры: fetchTracksByIds" },
    ] as const satisfies readonly PomsetLayer[],
    antichain: "∪ параллельных getQueryData, не TrackBySku",
    verdict: "антицепь единиц. Не композитный индекс избранное×жанр.",
    shape: "antichain",
  },
  {
    id: "year",
    title: "7. Год newer/older",
    what: "Сортировка уже найденного множества.",
    layers: [
      { type: "seq", label: "множество id (из ∩/∪ или каталога)" },
      { type: "seq", label: "sort createdDate (не membership)" },
    ] as const satisfies readonly PomsetLayer[],
    antichain: "нет",
    verdict: "не индекс. Не класть year в композитный ключ клиента.",
    shape: "chain",
  },
  {
    id: "nav-xor",
    title: "8. Главное или Мои треки (сайдбар)",
    what: "В одном клике одно, не оба. Это не антицепь pomset.",
    layers: [
      {
        type: "conflict",
        items: ["каталог TrackList пустые params", "hydrate missing TrackById"],
      },
    ] as const satisfies readonly PomsetLayer[],
    antichain: "нет — conflict / XOR, не ∩",
    verdict:
      "не склеивать в дерево и не рисовать горизонталью ∩. Prefetch — другой жест.",
    shape: "conflict",
  },
] as const;

const pomsetVerdict = [
  {
    title: "Фасеты artist ∩ genre и ∪ артистов",
    body: "Антицепь одноуровневых posting list. Композитное дерево (artist, genre) не строим: два порядка клика, мультиселект, year отдельно, N мелкий.",
  },
  {
    title: "Плейлист TrackSkuIds → TrackBySku",
    body: "Цепь задаёт порядок строк; lookup слотов — антицепь. «Дерево сценария» уже лежит в TrackSkuIds[], не в новом индексе.",
  },
  {
    title: 'Канон ["tracks","list",params]',
    body: "Материализация сценария с сервера, не клиентский B-tree. Её не заменить цепочкой ∩.",
  },
  {
    title: "Сайдбар Главное vs Избранное",
    body: "XOR / conflict. На одной горизонтали с ∩ фасетов не рисовать — иначе «оба сразу».",
  },
] as const;

function PomsetDiagram({ layers }: { layers: readonly PomsetLayer[] }) {
  return (
    <ol className="m-0 flex list-none flex-col items-stretch gap-0 p-0">
      {layers.map((layer, index) => (
        <li key={index} className="flex flex-col items-stretch">
          {layer.type === "seq" ? (
            <p className="border border-[#333] bg-[#1f1f1f] px-2 py-1.5 text-center font-mono text-[11px] leading-4 text-[#ededed]">
              {layer.label}
            </p>
          ) : null}
          {layer.type === "antichain" ? (
            <div className="border border-dashed border-[#7dd3fc] bg-[#161616] px-2 py-2">
              <p className="mb-1 text-center font-mono text-[10px] tracking-wide text-[#7dd3fc] uppercase">
                антицепь {layer.op}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {layer.items.map((item) => (
                  <span
                    key={item}
                    className="border border-[#333] bg-[#1f1f1f] px-2 py-1 font-mono text-[11px] text-[#ededed]"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
          {layer.type === "conflict" ? (
            <div className="border border-dashed border-[#f59e0b] bg-[#161616] px-2 py-2">
              <p className="mb-1 text-center font-mono text-[10px] tracking-wide text-[#f59e0b] uppercase">
                conflict XOR — не антицепь
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {layer.items.map((item) => (
                  <span
                    key={item}
                    className="border border-[#333] bg-[#1f1f1f] px-2 py-1 font-mono text-[11px] text-[#ededed]"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
          {index < layers.length - 1 ? (
            <p
              className="py-0.5 text-center font-mono text-[10px] text-[#737373]"
              aria-hidden
            >
              ↓ happens-before
            </p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

export function QueryCachePomsets() {
  return (
    <section className="mb-8">
      <h2 className="mb-3 text-[11px] font-semibold tracking-[0.12em] text-[#737373] uppercase">
        Сценарии UI → pomset
      </h2>
      <p className="mb-4 max-w-3xl text-[12px] leading-5 text-[#a3a3a3]">
        Тот же набор из восьми config, что в DSM: порядок событий кеша, не
        coverage. Стрелка — happens-before. Рамка с ∩/∪ — антицепь в{" "}
        <em className="not-italic text-[#e5e5e5]">одном</em> прогоне. XOR
        (Главное или Избранное) — conflict, не мешок индексов. Пока рельса DSM
        читается с трудом, карточка показывает, где цепь, где параллель, где
        выбор.
      </p>
      <ol className="mb-6 list-none space-y-1 border border-[#333] bg-[#1f1f1f] px-4 py-3 font-mono text-[12px] text-[#d4d4d4]">
        {pomsetScenarios.map((row) => (
          <li key={row.id}>
            <span className="text-[#7dd3fc]">{row.title}</span>
            <span className="text-[#737373]"> — </span>
            {row.what}
          </li>
        ))}
      </ol>
      <div className="mb-4 grid gap-3 lg:grid-cols-2">
        {pomsetScenarios.map((row) => (
          <article
            key={row.id}
            className="border border-[#333] bg-[#222] px-3 py-3"
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-mono text-[12px] text-[#7dd3fc]">
                {row.title}
              </h3>
              <span
                className={cn(
                  "font-mono text-[10px] uppercase tracking-wide",
                  row.shape === "conflict"
                    ? "text-[#f59e0b]"
                    : row.shape === "antichain"
                      ? "text-[#7dd3fc]"
                      : "text-[#10b981]",
                )}
              >
                {row.shape === "conflict"
                  ? "XOR"
                  : row.shape === "antichain"
                    ? "антицепь"
                    : "цепь"}
              </span>
            </div>
            <PomsetDiagram layers={row.layers} />
            <p className="mt-2 text-[11px] leading-4 text-[#737373]">
              антицепь: {row.antichain}
            </p>
            <p className="mt-1 text-[12px] leading-5 text-[#d4d4d4]">
              <span className="text-[#a3a3a3]">решение · </span>
              {row.verdict}
            </p>
          </article>
        ))}
      </div>
      <h3 className="mb-3 text-[11px] font-semibold tracking-[0.12em] text-[#737373] uppercase">
        Вердикт: дерево или антицепь
      </h3>
      <div className="grid gap-3 md:grid-cols-2">
        {pomsetVerdict.map((row) => (
          <article
            key={row.title}
            className="border border-[#333] bg-[#222] px-3 py-3"
          >
            <h4 className="mb-1 font-mono text-[12px] text-[#7dd3fc]">
              {row.title}
            </h4>
            <p className="text-[12px] leading-5 text-[#d4d4d4]">{row.body}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
