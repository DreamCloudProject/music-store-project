import { useState } from "react";

import { cn } from "@/shared/lib";

import { QueryCacheDsm, QueryCacheManifest, QueryCachePomsets } from "..";
import {
  cacheCells,
  cacheEntities,
  cacheLinks,
  type CacheCellId,
  type CacheEntityId,
} from "../ui/cache-graph-model";
import { QueryCacheGraph } from "../ui/QueryCacheGraph";
import { QueryCacheXstatePlayer } from "../ui/QueryCacheXstatePlayer";

/** Доли 0…1 по коду, не по delay MSW. */
const scenarios = [
  {
    id: "set-unit",
    title: "Каталог → tracks byId",
    edge: "множество → единица",
    coverage: 1,
    labeled: 1,
    leak: 0,
    obligation: 0,
    legal: true,
    note: "upsert на каждой странице. Канон своего списка, не черновик.",
  },
  {
    id: "filter-ab",
    title: "Фильтр A → фильтр B",
    edge: "параллельные индексы",
    coverage: 1,
    labeled: 1,
    leak: 0,
    obligation: 0,
    legal: true,
    note: "placeholder из indexes (byArtist/byGenre/bySku), шиммер + хвост. Coverage 1 = черновик собран, не CMS-страница. Канон — page 1 сети, ∩ не заменяет.",
  },
  {
    id: "reload-list",
    title: "Reload того же фильтра",
    edge: "incomplete",
    coverage: 1,
    labeled: 1,
    leak: 0,
    obligation: 0,
    legal: true,
    note: "без фильтров persist list. Reload: page 1 канон, хвост 2+ в TrackListPotential.",
  },
  {
    id: "pl-set-unit",
    title: "PlaylistList → playlist byId",
    edge: "множество → единица",
    coverage: 1,
    labeled: 1,
    leak: 0,
    obligation: 0,
    legal: true,
    note: "upsert + persist. Тень страниц есть, как у треков.",
  },
  {
    id: "pl-unit-set",
    title: "byId → карточка, пока list pending",
    edge: "единица → множество",
    coverage: 1,
    labeled: 1,
    leak: 0,
    obligation: 1,
    legal: true,
    note: "placeholderData из доступных byId: помеченные карточки + хвост скелетонов. Не пишем list из единицы; сеть подтверждает состав и порядок.",
  },
  {
    id: "pl-tracks-home",
    title: "Плейлист с главной → таблица",
    edge: "TrackSkuIds ∩ TrackBySku",
    coverage: 1,
    labeled: 1,
    leak: 0,
    obligation: 0,
    legal: true,
    note: "pomset 4, толстый префикс: ingest каталога уже был. placeholder: TrackSkuIds ∩ TrackBySku в порядке состава, шиммер. Канон — search embeddedSku.",
  },
  {
    id: "pl-tracks-deep",
    title: "Deep-link плейлиста → таблица",
    edge: "то же ребро, тонкий префикс",
    coverage: 0.25,
    labeled: 1,
    leak: 0,
    obligation: 0.75,
    legal: true,
    note: "pomset 5: без ingest каталога тела могут отсутствовать. Индексы восстанавливаются из byId, включая гидратацию избранного. 0.25 — условная калибровка, не измерение; холодные дыры закрывает канон search.",
  },
  {
    id: "my-tracks",
    title: "Избранное → FavoriteTracks",
    edge: "FavoriteIds + TrackById",
    coverage: 0.75,
    labeled: 1,
    leak: 0,
    obligation: 0.25,
    legal: true,
    note: "строки из byId, дыры fetchTracksByIds. Hover/focus «Мои треки» прогревает только missing; тот же ключ использует страница. 0.75 — условная тень до жеста, не замер. Prefetch не гарантирует 1 до завершения сети.",
  },
  {
    id: "player",
    title: "Строка таблицы → плеер",
    edge: "unit уже в RAM",
    coverage: 1,
    labeled: 1,
    leak: 0,
    obligation: 0,
    legal: true,
    note: "Zustand очередь, объект из таблицы / getQueryData(byId). Сети нет.",
  },
] as const;

const chainMeanings = [
  {
    title: "Время",
    example: "page 1 → ingest → page 2; ∩ lookup → placeholder → канон",
    body: "События кеша. Переставить = другой прогон. Placeholder после ∩ — потомок антицепи целиком. Индекс «дерево страниц» не нужен.",
  },
  {
    title: "Выдача",
    example:
      "TrackSkuIds pos: Harbor на экране третьим, даже если ingest был раньше Neon; ORDER BY year",
    body: "Порядок строк, не кто раньше попал в byId. На коротком составе — перебор массива. Год — только выдача, не membership.",
  },
  {
    title: "Ключ",
    example: "UNIQUE(playlist_id, pos); не строить (artist, genre)",
    body: "Выдачу или путь join записали в составной индекс одной таблицы. Меняет форму: антицепь склеивается в Sequence. Пока ключа нет, цепь сценария — время и/или выдача.",
  },
] as const;

const coverageWithoutLeak = [
  "Сделано: помеченные карточки из byId, пока list pending (pl-unit-set 0→1). Канон списка не подменяется.",
  "Ложные дыры индекса: восстановление из byId и единый ingest избранного. Одного равенства счётчиков недостаточно при GC и замене карточек.",
  "Сделано: hover/focus «Мои треки» + fetchTracksByIds только missing, без повторного GET ids. Холодный кеш и незавершённый prefetch не объявляем полными.",
] as const;

const joinPlan = [
  "Плейлист→трек: индекс должен соответствовать телам byId; одинаковое число разных id ещё не доказывает полноту.",
  "Артист/жанр→трек: дописывать id, не клонировать Record; Set вместо includes.",
  "Трек→фасет: потенциал с новой карточки в rememberTrack; полный скрейп только если persist byId без ingest.",
  "Список A→B: search/year по суженному TrackIds; не дублировать фильтр sku/артист/жанр.",
  "Pomset: ∩/∪ фасетов — антицепь 1-level; TrackSkuIds — цепь порядка; XOR сайдбара не горизонталь ∩; канон TrackList не заменять деревом.",
] as const;

const holeKinds = [
  {
    id: "missing-body",
    title: "нет тела",
    body: "byId пуст. Лечится prefetch missing / канон единицы. Не выдумывать строку из индекса без карточки.",
  },
  {
    id: "missing-index",
    title: "нет индекса",
    body: "карточка в byId есть, posting list отстал (persist). Ложная дыра. Восстановление по телам, не доверие одному счётчику.",
  },
  {
    id: "not-in-universe",
    title: "нет в универсуме",
    body: "CMS ещё не видели. incomplete. Только сеть. Трогать = leak.",
  },
] as const;

const companionMetrics = [
  {
    id: "prefix",
    title: "coverage | prefix",
    value: "две строки плейлиста",
    body: "pomset 4 (с главной) = 1; pomset 5 (deep-link) = 0.25. Одно ребро, разный префикс. XOR сайдбара сюда не усреднять.",
  },
  {
    id: "t-split",
    title: "T_ph vs T_canon",
    value: "разные рычаги",
    body: "Индекс и корректный ingest двигают помеченный placeholder. Prefetch двигает свой ключ. Один latency снова склеит решения.",
  },
  {
    id: "inflight",
    title: "canon in-flight ≤ 1",
    value: "правило",
    body: "Не два tracks list в один тик. Можно иметь полный черновик и всё равно сжечь соседний канон. Prefetch без этого числа — «ещё кнопка да».",
  },
  {
    id: "precision",
    title: "prefetch precision",
    value: "пока не калибруем",
    body: "использовали до gc / стартовали. На Мои треки / Главное при промахе / Назад prefetch подключён к hover/focus. На карусели и фасете не запускаем. Телеметрии precision пока нет.",
  },
  {
    id: "scan-tax",
    title: "scan tax",
    value: "есть разрывы",
    body: "спред Record, includes, completeness-скан byId, повторный filterTracksForUi. Закрытие бьёт сюда, слоты экрана те же. В overall не входит.",
  },
] as const;

const navPrefetch = [
  {
    id: "pl-card",
    place: "Карусель плейлистов",
    verdict: "нет hover",
    good: false,
    note: "sku уже в карточке (list→byId). Page 1 треков на mouseenter жжёт ~24 с × видимые карточки. Лишь pointerdown / 300 мс, 1 in-flight, если bySku тонкий.",
  },
  {
    id: "nav-my",
    place: "Сайдбар «Мои треки»",
    verdict: "да",
    good: true,
    note: "Два пункта меню, высокое намерение. Ids избранного уже на Главной. Prefetch только missing byId (fetchTracksByIds), не повторный GET ids.",
  },
  {
    id: "nav-home-from-fav",
    place: "Сайдбар «Главное» с Избранного",
    verdict: "да если промах",
    good: true,
    note: "Пустой каталог часто persist. Если ключа нет (зашли сразу в /my-tracks) — prefetch page 1 каталога на hover «Главное».",
  },
  {
    id: "pl-back",
    place: "«Назад» в плейлисте",
    verdict: "да на жест",
    good: true,
    note: "Одна кнопка, P(назад) высокая. Не prefetch каталога на mount плейлиста (параллель с каноном состава). Hover/focus Назад или после success состава.",
  },
  {
    id: "land-filter",
    place: "Главная сразу с фильтром в URL",
    verdict: "не сразу",
    good: false,
    note: "Prefetch пустого каталога конкурирует с page 1 фильтра. После success — hover логотипа / Главное / сброс чипов. Persist часто no-op.",
  },
  {
    id: "facet-item",
    place: "Пункт фильтра артист/жанр",
    verdict: "нет",
    good: false,
    note: "Формально «провалиться» можно. Плотный список, дорогой search, placeholder из индекса уже есть.",
  },
  {
    id: "infinite",
    place: "Следующая страница infinite",
    verdict: "уже есть",
    good: true,
    note: "Треки / плейлисты / фасет: onEndReached. Это не hover-prefetch.",
  },
  {
    id: "logo",
    place: "Логотип «На главную»",
    verdict: "как Главное",
    good: true,
    note: "Тот же жест, что сайдбар. Имеет смысл, если пустого каталога нет в кеше и текущий list уже settled.",
  },
] as const;

function scenarioScore(row: (typeof scenarios)[number]) {
  return row.legal ? row.coverage * row.labeled * (1 - row.leak) : 0;
}

const coverage =
  scenarios.reduce((sum, row) => sum + row.coverage, 0) / scenarios.length;
const labeledShown = scenarios.filter((row) => row.coverage > 0);
const labeled =
  labeledShown.reduce((sum, row) => sum + row.labeled, 0) / labeledShown.length;
const leak =
  scenarios.reduce((sum, row) => sum + row.leak, 0) / scenarios.length;
const holes = 1 - coverage;
const obligation =
  scenarios.reduce((sum, row) => sum + row.obligation, 0) / scenarios.length;
const purity = 1 - leak;
const overall = coverage * labeled * purity;

function pct(value: number) {
  return Math.round(value * 100);
}

function scoreColor(score: number) {
  if (score >= 90) return "#0cce6b";
  if (score >= 50) return "#ffa400";
  return "#ff4e42";
}

function Gauge({
  score,
  label,
  size = 168,
  invert,
}: {
  score: number;
  label: string;
  size?: number;
  invert?: boolean;
}) {
  const stroke = size > 140 ? 10 : 7;
  const r = (size - stroke) / 2 - 4;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - score / 100);
  const color = invert ? scoreColor(100 - score) : scoreColor(score);
  return (
    <div className="flex flex-col items-center gap-2">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-label={`${label}: ${score} из 100`}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#3d3d3d"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
        <text
          x="50%"
          y="48%"
          textAnchor="middle"
          dominantBaseline="middle"
          fill="#ededed"
          fontSize={size > 140 ? 42 : 22}
          fontWeight="600"
          fontFamily="ui-sans-serif, system-ui, sans-serif"
        >
          {score}
        </text>
      </svg>
      <p className="max-w-[11rem] text-center text-[11px] leading-4 tracking-wide text-[#a1a1a1] uppercase">
        {label}
      </p>
    </div>
  );
}

const observerRows = [
  {
    status: "fresh",
    key: '["tracks","list",params]',
    stale: "30m",
    gc: "30m",
    persist: "да, пустые params",
    flags: "infinite · upsert byId · incomplete · кнопка refetch",
  },
  {
    status: "fresh",
    key: '["tracks","potential"]',
    stale: "∞ / RAM",
    gc: "30m",
    persist: "нет",
    flags: "хвост reload/fetchNext · не persist",
  },
  {
    status: "fresh",
    key: '["tracks","byId",id]',
    stale: "как список",
    gc: "30m",
    persist: "да, тень страниц",
    flags: "set→unit · не каталог-4000",
  },
  {
    status: "fresh",
    key: '["tracks","indexes"]',
    stale: "∞",
    gc: "30m",
    persist: "да, тень byId",
    flags: "bySku / byArtist / byGenre · ingest · placeholder фильтра",
  },
  {
    status: "fresh",
    key: '["playlists","list"]',
    stale: "30m",
    gc: "30m",
    persist: "да",
    flags: "infinite · page 5 · upsert byId · кнопка refetch",
  },
  {
    status: "fresh",
    key: '["playlists","byId",id]',
    stale: "30m",
    gc: "30m",
    persist: "да, тень списка",
    flags: "upsert + fetch при дыре · placeholder списка, не запись list",
  },
  {
    status: "fresh",
    key: '["track-filters",kind]',
    stale: "30m",
    gc: "30m",
    persist: "да",
    flags: "infinite · page 5 · artists Product.id · persist",
  },
  {
    status: "fresh",
    key: '["track-filters",kind,"potential"]',
    stale: "∞ / RAM",
    gc: "30m",
    persist: "нет",
    flags: "скрейп из tracks byId · не в каноне kind · шиммер",
  },
  {
    status: "stale",
    key: '["tracks","favorites",username]',
    stale: "5m",
    gc: "до clear",
    persist: "нет",
    flags: "личное · optimistic · clearOnSessionEnd",
  },
  {
    status: "inactive",
    key: "PlayerQueue Zustand",
    stale: "—",
    gc: "сессия",
    persist: "нет",
    flags: "не RQ · getQueryData(byId)",
  },
] as const;

const statusDot: Record<(typeof observerRows)[number]["status"], string> = {
  fresh: "bg-[#10b981]",
  stale: "bg-[#f59e0b]",
  inactive: "bg-[#737373]",
};

function isCacheCell(id: string): id is CacheCellId {
  return cacheCells.some((row) => row.id === id);
}

function QueryCacheAtlas() {
  const [cell, setCell] = useState<CacheCellId>("list");
  const [link, setLink] = useState<string>();
  const [center, setCenter] = useState<{ kind: "node" | "edge"; id: string }>({
    kind: "node",
    id: "list",
  });

  function pickCell(id: CacheCellId) {
    setCell(id);
    setLink(undefined);
    setCenter({ kind: "node", id });
  }

  function pickEntity(id: CacheEntityId) {
    const row = cacheEntities.find((entity) => entity.id === id);
    const first = row?.cells[0];
    if (first) setCell(first);
    setLink(undefined);
    setCenter({ kind: "node", id: `entity:${id}` });
  }

  function pickLink(id: string) {
    const row = cacheLinks.find((item) => item.id === id);
    if (row && row.from !== cell && row.to !== cell) {
      setCell(row.from);
    }
    setLink(id);
    setCenter({ kind: "edge", id });
  }

  function pickNode(id: string) {
    if (isCacheCell(id)) {
      pickCell(id);
      return;
    }
    if (id.startsWith("entity:")) {
      const entityId = id.slice("entity:".length);
      const row = cacheEntities.find((entity) => entity.id === entityId);
      if (row) {
        pickEntity(row.id);
        return;
      }
    }
    setLink(undefined);
    setCenter({ kind: "node", id });
  }

  return (
    <>
      <QueryCacheXstatePlayer
        cell={cell}
        link={link}
        center={center}
        onPickNode={pickNode}
        onPickLink={pickLink}
      />
      <QueryCacheGraph
        pick={cell}
        pickLink={link}
        onPickCell={pickCell}
        onPickLink={pickLink}
        onPickEntity={pickEntity}
      />
    </>
  );
}

export function QueryCachePage() {
  return (
    <div className="-mx-6 -mt-10 -mb-10 min-h-[calc(100vh-5rem)] bg-[#1a1a1a] px-5 py-5 font-sans text-[13px] text-[#e5e5e5]">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#333] pb-4">
        <div className="flex items-center gap-3">
          <span className="flex size-8 items-center justify-center rounded-md bg-[#3b82f6] text-sm font-bold text-white">
            Q
          </span>
          <div>
            <h1 className="text-[15px] font-semibold tracking-tight text-white">
              Query Observer
            </h1>
            <p className="text-[11px] text-[#a3a3a3]">
              ячейки · xstate 4 · манифест · DSM
            </p>
          </div>
        </div>
        <p className="rounded border border-[#404040] bg-[#222] px-2 py-1 font-mono text-[11px] text-[#7dd3fc]">
          persist buster public-v5
        </p>
      </header>

      <section className="mb-4 flex flex-wrap items-end justify-center gap-8 border border-[#333] bg-[#222] px-6 py-6">
        <Gauge score={pct(overall)} label="Полнота проекции" />
        <Gauge score={pct(coverage)} label="Coverage" size={112} />
        <Gauge score={pct(labeled)} label="Labeled" size={112} />
        <Gauge score={pct(purity)} label="1 − leak" size={112} />
      </section>
      <div className="mb-8 flex flex-wrap justify-center gap-6 border border-[#333] bg-[#1f1f1f] px-4 py-3 font-mono text-[12px] text-[#a3a3a3]">
        <span>
          holes <span className="text-[#f59e0b]">{pct(holes)}</span>
        </span>
        <span>
          obligation <span className="text-[#7dd3fc]">{pct(obligation)}</span>
        </span>
        <span>
          legal {scenarios.filter((row) => row.legal).length}/{scenarios.length}
        </span>
      </div>

      <p className="mb-8 max-w-3xl text-[12px] leading-5 text-[#a3a3a3]">
        Не скорость сети: насколько сценарий B собирается из ключей A.{" "}
        <code className="text-[#7dd3fc]">labeled</code> — только по сценариям с
        coverage &gt; 0 (пустое наскребание не штрафуем).{" "}
        <code className="text-[#7dd3fc]">obligation</code> не входит в итог:
        свой ключ всё равно качаем. Prefetch и scan tax в эти доли не входят:
        prefetch сдвигает obligation влево, разрывы индекса — ложные дыры и
        лишнюю работу. Это статическая модель сценариев, не телеметрия кеша:
        0.25 и 0.75 — условные калибровки. Сайдбар уже показывает byId с меткой;
        вниз тянут холодный префикс плейлиста и неполные тела избранного.
        Отсутствующие в кеше данные нельзя получить без сети.
      </p>

      <h2 className="mb-3 text-[11px] font-semibold tracking-[0.12em] text-[#737373] uppercase">
        Сценарии
      </h2>
      <div className="mb-8 overflow-x-auto border border-[#333]">
        <table className="w-full min-w-[960px] border-collapse text-left font-mono text-[11px]">
          <thead className="bg-[#2a2a2a] text-[#a3a3a3]">
            <tr>
              {[
                "сценарий",
                "ребро",
                "cov",
                "holes",
                "labeled",
                "leak",
                "obl",
                "legal",
                "score",
              ].map((h) => (
                <th key={h} className="px-3 py-2 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {scenarios.map((row) => {
              const score = scenarioScore(row);
              return (
                <tr
                  key={row.id}
                  className="border-t border-[#333] bg-[#1f1f1f]"
                >
                  <td className="px-3 py-2 text-[#ededed]">
                    <div>{row.title}</div>
                    <p className="mt-1 max-w-[22rem] font-sans text-[11px] leading-4 text-[#737373]">
                      {row.note}
                    </p>
                  </td>
                  <td className="px-3 py-2 text-[#7dd3fc]">{row.edge}</td>
                  <td className="px-3 py-2">{pct(row.coverage)}</td>
                  <td className="px-3 py-2">{pct(1 - row.coverage)}</td>
                  <td className="px-3 py-2">{pct(row.labeled)}</td>
                  <td className="px-3 py-2">{pct(row.leak)}</td>
                  <td className="px-3 py-2">{pct(row.obligation)}</td>
                  <td className="px-3 py-2 text-[#10b981]">да</td>
                  <td
                    className="px-3 py-2 font-semibold"
                    style={{ color: scoreColor(pct(score)) }}
                  >
                    {pct(score)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <QueryCacheAtlas />

      <QueryCacheManifest />

      <h2 className="mb-3 text-[11px] font-semibold tracking-[0.12em] text-[#737373] uppercase">
        История: DSM и config
      </h2>
      <QueryCacheDsm />

      <QueryCachePomsets />

      <h3 className="mb-3 text-[11px] font-semibold tracking-[0.12em] text-[#737373] uppercase">
        Цепь: время · выдача · ключ
      </h3>
      <p className="mb-4 max-w-3xl text-[12px] leading-5 text-[#a3a3a3]">
        Цепь сценария — связь прогона. Многоуровневый индекс — необязательный
        снимок этой связи. Часто достаточно перебора короткого массива /
        TrackIds.
      </p>
      <div className="mb-8 grid gap-3 md:grid-cols-3">
        {chainMeanings.map((row) => (
          <article
            key={row.title}
            className="border border-[#333] bg-[#222] px-3 py-3"
          >
            <h4 className="mb-1 font-mono text-[12px] text-[#7dd3fc]">
              {row.title}
            </h4>
            <p className="mb-2 font-mono text-[11px] leading-4 text-[#a3a3a3]">
              {row.example}
            </p>
            <p className="text-[12px] leading-5 text-[#d4d4d4]">{row.body}</p>
          </article>
        ))}
      </div>
      <h2 className="mb-3 text-[11px] font-semibold tracking-[0.12em] text-[#737373] uppercase">
        Навигационный prefetch
      </h2>
      <p className="mb-4 max-w-3xl text-[12px] leading-5 text-[#a3a3a3]">
        Роут, не join. Высокая P(жест) × дыра без placeholder × не жечь соседний
        канон. Hover по складу объектов почти никогда не проходит.
      </p>
      <div className="mb-8 grid gap-3 lg:grid-cols-2">
        {navPrefetch.map((row) => (
          <article
            key={row.id}
            className="border border-[#333] bg-[#222] px-3 py-3"
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-mono text-[12px] text-[#7dd3fc]">
                {row.place}
              </h3>
              <span
                className={cn(
                  "font-mono text-[10px] uppercase tracking-wide",
                  row.good ? "text-[#10b981]" : "text-[#f59e0b]",
                )}
              >
                {row.verdict}
              </span>
            </div>
            <p className="text-[12px] leading-5 text-[#d4d4d4]">{row.note}</p>
          </article>
        ))}
      </div>

      <h2 className="mb-3 text-[11px] font-semibold tracking-[0.12em] text-[#737373] uppercase">
        Шкалы рядом с coverage
      </h2>
      <p className="mb-4 max-w-3xl text-[12px] leading-5 text-[#a3a3a3]">
        Не подмешивать в gauges. Prefetch и config не меняют формулу{" "}
        <code className="text-[#7dd3fc]">coverage × labeled × (1 − leak)</code>.
        Дыры по роду — не то же, что{" "}
        <code className="text-[#7dd3fc]">holes = 1 − coverage</code>.
      </p>
      <div className="mb-4 grid gap-3 md:grid-cols-3">
        {holeKinds.map((row) => (
          <article
            key={row.id}
            className="border border-[#333] bg-[#222] px-3 py-3"
          >
            <h3 className="mb-1 font-mono text-[12px] text-[#f59e0b]">
              {row.title}
            </h3>
            <p className="text-[12px] leading-5 text-[#d4d4d4]">{row.body}</p>
          </article>
        ))}
      </div>
      <div className="mb-8 grid gap-3 lg:grid-cols-2">
        {companionMetrics.map((row) => (
          <article
            key={row.id}
            className="border border-[#333] bg-[#222] px-3 py-3"
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-mono text-[12px] text-[#7dd3fc]">
                {row.title}
              </h3>
              <span className="font-mono text-[10px] uppercase tracking-wide text-[#a3a3a3]">
                {row.value}
              </span>
            </div>
            <p className="text-[12px] leading-5 text-[#d4d4d4]">{row.body}</p>
          </article>
        ))}
      </div>

      <h2 className="mb-3 text-[11px] font-semibold tracking-[0.12em] text-[#737373] uppercase">
        Observer
      </h2>
      <div className="mb-8 overflow-x-auto border border-[#333]">
        <table className="w-full min-w-[720px] border-collapse text-left font-mono text-[11px]">
          <thead className="bg-[#2a2a2a] text-[#a3a3a3]">
            <tr>
              {[
                "",
                "queryKey",
                "staleTime",
                "gcTime",
                "persist",
                "политика",
              ].map((h) => (
                <th key={h} className="px-3 py-2 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {observerRows.map((row) => (
              <tr key={row.key} className="border-t border-[#333] bg-[#1f1f1f]">
                <td className="px-3 py-2">
                  <span
                    className={cn(
                      "inline-block size-2 rounded-full",
                      statusDot[row.status],
                    )}
                    title={row.status}
                  />
                </td>
                <td className="px-3 py-2 text-[#7dd3fc]">{row.key}</td>
                <td className="px-3 py-2 text-[#d4d4d4]">{row.stale}</td>
                <td className="px-3 py-2 text-[#d4d4d4]">{row.gc}</td>
                <td className="px-3 py-2 text-[#d4d4d4]">{row.persist}</td>
                <td className="px-3 py-2 text-[#a3a3a3]">{row.flags}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mb-3 text-[11px] font-semibold tracking-[0.12em] text-[#737373] uppercase">
        Где поднять coverage без leak
      </h2>
      <ul className="mb-4 space-y-2 border border-[#333] bg-[#222] px-4 py-3 text-[12px] leading-5 text-[#d4d4d4]">
        {coverageWithoutLeak.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <h3 className="mb-3 text-[11px] font-semibold tracking-[0.12em] text-[#737373] uppercase">
        Scan tax — не coverage
      </h3>
      <ul className="space-y-2 border border-[#333] bg-[#222] px-4 py-3 text-[12px] leading-5 text-[#d4d4d4]">
        {joinPlan.map((item) => (
          <li key={item}>{item}</li>
        ))}
        <li>
          Prefetch карусели/фасета и два tracks list сразу — contention /
          precision, не проекция.
        </li>
      </ul>
    </div>
  );
}
