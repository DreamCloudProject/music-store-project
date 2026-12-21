import { cn } from "@/shared/lib";

import {
  cacheCell,
  cacheEntities,
  cacheNotCells,
  cacheParamsFrom,
  cacheWriteWhy,
  entityOf,
  entityRole,
  exampleOfLink,
  fetchKindLabel,
  linksSplit,
  observersOf,
  persistAudienceLabel,
  persistCaption,
  persistDocumentLabel,
  persistViaOf,
  type CacheCellId,
  type CacheEntityId,
  type CacheLink,
} from "../ui/cache-graph-model";
import { DraftStepInformer } from "../ui/QueryCacheDraftExample";

function Chip({
  id,
  on,
  onPick,
}: {
  id: CacheCellId;
  on: boolean;
  onPick: (id: CacheCellId) => void;
}) {
  const cell = cacheCell(id);
  if (!cell) return null;
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onPick(id);
      }}
      className={cn(
        "border px-1.5 py-0.5 font-mono text-[10px]",
        on
          ? "border-[#7dd3fc] text-[#7dd3fc]"
          : "border-[#444] text-[#d4d4d4] hover:border-[#666]",
      )}
    >
      {cell.short}
    </button>
  );
}

function linkRole(pick: CacheCellId, link: CacheLink) {
  if (link.dir === "write") {
    return link.from === pick ? "пишет →" : "слот ←";
  }
  return link.to === pick ? "читает ←" : "отсюда читают →";
}

function LinkCard({
  link,
  pick,
  on,
  onPickCell,
  onPickLink,
}: {
  link: CacheLink;
  pick: CacheCellId;
  on: boolean;
  onPickCell: (id: CacheCellId) => void;
  onPickLink: (id: string) => void;
}) {
  const other = link.from === pick ? link.to : link.from;
  const outgoingWrite = link.dir === "write" && link.from === pick;
  return (
    <div
      className={cn(
        "flex w-full items-start gap-2 px-2 py-1.5",
        on
          ? "border border-[#7dd3fc] bg-[#1c252c]"
          : outgoingWrite
            ? "border border-[#5b4a1f] bg-[#1f1c14]"
            : "border border-dashed border-[#444] bg-[#1f1f1f]",
      )}
    >
      <button
        type="button"
        onClick={() => onPickLink(link.id)}
        className="min-w-0 flex-1 text-left"
      >
        <p
          className={cn(
            "font-mono text-[10px] uppercase tracking-wide",
            on
              ? "text-[#7dd3fc]"
              : outgoingWrite
                ? "text-[#f59e0b]"
                : "text-[#86efac]",
          )}
        >
          {linkRole(pick, link)} · {link.rank}
        </p>
        <p className="text-[12px] leading-4 text-[#d4d4d4]">{link.what}</p>
      </button>
      <Chip id={other} on={other === pick} onPick={onPickCell} />
    </div>
  );
}

function LinkStack({
  links,
  pick,
  pickLink,
  onPickCell,
  onPickLink,
}: {
  links: CacheLink[];
  pick: CacheCellId;
  pickLink?: string;
  onPickCell: (id: CacheCellId) => void;
  onPickLink: (id: string) => void;
}) {
  if (!links.length) return null;
  return (
    <div className="flex w-full flex-col items-center gap-2">
      {links.map((link) => (
        <LinkCard
          key={link.id}
          link={link}
          pick={pick}
          on={link.id === pickLink}
          onPickCell={onPickCell}
          onPickLink={onPickLink}
        />
      ))}
    </div>
  );
}

export function QueryCacheGraph({
  pick,
  pickLink,
  onPickCell,
  onPickLink,
  onPickEntity,
}: {
  pick: CacheCellId;
  pickLink?: string;
  onPickCell: (id: CacheCellId) => void;
  onPickLink: (id: string) => void;
  onPickEntity: (id: CacheEntityId) => void;
}) {
  const cell = cacheCell(pick);
  const entity = entityOf(pick);
  const links = linksSplit(pick);
  const params = cacheParamsFrom[pick] ?? [];
  const observers = observersOf(pick);
  const incoming = [...links.peek.cross, ...links.fill.cross];
  const incomingIntra = [...links.peek.intra, ...links.fill.intra];
  const outgoingIntra = [...links.fanout.intra, ...links.peeked.intra];
  const outgoingCross = [...links.fanout.cross, ...links.peeked.cross];
  const selectedLink = [
    ...incoming,
    ...incomingIntra,
    ...outgoingIntra,
    ...outgoingCross,
  ].find((row) => row.id === pickLink);
  const example = selectedLink ? exampleOfLink(selectedLink.id) : undefined;

  if (!cell || !entity) return null;

  const ownCanonEmpty = incoming.length === 0 && incomingIntra.length === 0;

  return (
    <section className="mb-8 border border-[#333] bg-[#161616]">
      <div className="border-b border-[#333] px-3 py-2">
        <h2 className="text-[11px] font-semibold tracking-[0.12em] text-[#737373] uppercase">
          Ячейки кеша
        </h2>
        <p className="mt-1 max-w-4xl text-[12px] leading-5 text-[#a3a3a3]">
          Атлас — по сущности (множество, единица, срезы, потенциал), внутри
          слои. Ячейка — <code className="text-[#7dd3fc]">queryKey</code>. Рамка
          по центру — полустандарт: каждое ребро своей сущности (что кладём /
          что читаем). Снаружи — чужие сущности. Чтение и запись можно выделить
          — таблицы информера внизу. Хелпер в коде может закрыть несколько
          рёбер; здесь рёбра, не имена функций.
        </p>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-[#737373]">
          {cacheNotCells.map((row) => (
            <li key={row}>{row}</li>
          ))}
        </ul>
      </div>

      <nav
        aria-label="атлас сущностей"
        className="flex gap-3 overflow-x-auto border-b border-[#333] p-3"
      >
        {cacheEntities.map((row) => {
          const onEntity = row.id === entity.id;
          return (
            <div
              key={row.id}
              className={cn(
                "min-w-[10.5rem] shrink-0 border-l pl-2",
                onEntity ? "border-[#3d6a8a]" : "border-[#2a2a2a]",
              )}
            >
              <button
                type="button"
                onClick={() => onPickEntity(row.id)}
                className={cn(
                  "mb-0.5 font-mono text-[10px] tracking-wide uppercase",
                  onEntity
                    ? "text-[#8eb4c9]"
                    : "text-[#737373] hover:text-[#a3a3a3]",
                )}
              >
                {row.title}
              </button>
              <p className="mb-1 text-[10px] leading-3 text-[#555]">
                {row.hint}
              </p>
              <div className="flex flex-wrap gap-1">
                {row.cells.map((id) => {
                  const item = cacheCell(id);
                  if (!item) return null;
                  const on = id === pick;
                  const n = observersOf(id).length;
                  const role = entityRole(row.id, id);
                  return (
                    <button
                      key={id}
                      type="button"
                      title={role ? `${item.short} · ${role}` : item.short}
                      onClick={() => onPickCell(id)}
                      className={cn(
                        "border px-1.5 py-1 text-left font-mono text-[10px]",
                        on
                          ? "border-[#7dd3fc] bg-[#1c252c] text-[#7dd3fc]"
                          : "border-[#2a2a2a] text-[#d4d4d4] hover:border-[#555]",
                      )}
                    >
                      <span>{item.short}</span>
                      <span className="ml-1 text-[#737373]">{n} obs</span>
                    </button>
                  );
                })}
              </div>
              {row.gap ? (
                <p className="mt-1 font-mono text-[9px] leading-3 text-[#555]">
                  {row.gap}
                </p>
              ) : null}
            </div>
          );
        })}
      </nav>

      <div className="px-3 py-4">
        <p className="mb-3 text-center font-mono text-[10px] tracking-wide text-[#737373] uppercase">
          улики · чужие сущности
        </p>
        <div className="mb-3 flex flex-col items-center gap-2">
          {ownCanonEmpty ? (
            <p className="w-full max-w-lg text-center text-[12px] leading-5 text-[#737373]">
              канон — свой {fetchKindLabel[cell.fetchKind]}
              {cell.fetchOwn ? " GET" : ""} на ячейке, не конус
            </p>
          ) : null}
          {incoming.length === 0 && !ownCanonEmpty ? (
            <p className="w-full max-w-lg text-center text-[12px] leading-5 text-[#555]">
              нет ребра из чужой сущности
            </p>
          ) : null}
          <LinkStack
            links={incoming}
            pick={pick}
            pickLink={pickLink}
            onPickCell={onPickCell}
            onPickLink={onPickLink}
          />
          {params.length ? (
            <div className="w-full max-w-lg border border-[#5b4a1f] bg-[#1f1c14] px-2 py-1.5">
              <p className="font-mono text-[10px] uppercase tracking-wide text-[#f59e0b]">
                params ключа · чужая сущность
              </p>
              <p className="mb-1 text-[11px] text-[#a3a3a3]">
                не данные — часть identity среза
              </p>
              <div className="flex flex-wrap gap-1">
                {params.map((row) => (
                  <span
                    key={row.field}
                    className="inline-flex items-center gap-1"
                  >
                    <Chip
                      id={row.cell}
                      on={row.cell === pick}
                      onPick={onPickCell}
                    />
                    <span className="font-mono text-[10px] text-[#737373]">
                      .{row.field}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <div className="mx-auto w-full max-w-xl border border-dashed border-[#3d6a8a] bg-[#152028] px-3 py-3">
          <p className="mb-2 text-center font-mono text-[10px] tracking-wide text-[#6b8aa3] uppercase">
            полустандарт · {entity.title}
          </p>
          <div className="mb-3 flex flex-wrap justify-center gap-1">
            {entity.cells.map((id) => {
              const role = entityRole(entity.id, id);
              return (
                <span key={id} className="inline-flex items-center gap-1">
                  <Chip id={id} on={id === pick} onPick={onPickCell} />
                  {role ? (
                    <span className="font-mono text-[9px] text-[#6b8aa3]">
                      {role}
                    </span>
                  ) : null}
                </span>
              );
            })}
          </div>

          {incomingIntra.length ? (
            <div className="mb-2">
              <LinkStack
                links={incomingIntra}
                pick={pick}
                pickLink={pickLink}
                onPickCell={onPickCell}
                onPickLink={onPickLink}
              />
            </div>
          ) : (
            <p className="mb-2 text-center text-[12px] leading-5 text-[#6b8aa3]">
              нет входящего ребра внутри сущности
            </p>
          )}

          <div className="mb-2 flex justify-center">
            <span className="font-mono text-[10px] tracking-wide text-[#86efac] uppercase">
              ↓ читает
            </span>
          </div>

          <article className="mb-2 border-2 border-[#7dd3fc] bg-[#1c252c] px-3 py-3">
            <p className="font-mono text-[13px] text-[#7dd3fc]">{cell.short}</p>
            <p className="mt-1 break-all font-mono text-[11px] text-[#ededed]">
              {cell.key}
            </p>
            <dl className="mt-2 grid grid-cols-2 gap-2 font-mono text-[10px] text-[#a3a3a3] sm:grid-cols-3">
              <div>
                <dt className="text-[#737373]">аудитория</dt>
                <dd>{persistAudienceLabel[cell.audience]}</dd>
              </div>
              <div>
                <dt className="text-[#737373]">документ</dt>
                <dd>{persistDocumentLabel[cell.document]}</dd>
              </div>
              <div>
                <dt className="text-[#737373]">запрос</dt>
                <dd>
                  {fetchKindLabel[cell.fetchKind]}
                  {cell.fetchOwn ? " · свой GET" : ""}
                </dd>
              </div>
              <div>
                <dt className="text-[#737373]">persist</dt>
                <dd>
                  {persistCaption(cell)}
                  {cell.persistOwn ? " · полуканон" : ""}
                </dd>
              </div>
              <div>
                <dt className="text-[#737373]">stale</dt>
                <dd>{cell.stale}</dd>
              </div>
              <div>
                <dt className="text-[#737373]">gc</dt>
                <dd>{cell.gc}</dd>
              </div>
            </dl>
            {persistViaOf(pick) ? (
              <p className="mt-2 flex flex-wrap items-center gap-1 text-[11px] leading-4 text-[#a3a3a3]">
                полнота persist ←
                <Chip id={persistViaOf(pick)!} on={false} onPick={onPickCell} />
              </p>
            ) : null}
            <p className="mt-2 text-[12px] leading-5 text-[#d4d4d4]">
              {cell.note}
            </p>
            <p className="mt-1 text-[11px] leading-4 text-[#737373]">
              {cell.fetchWhy}
            </p>
            <p className="mt-1 text-[11px] leading-4 text-[#737373]">
              {cell.persistWhy}
            </p>
            <p className="mt-1 text-[11px] leading-4 text-[#737373]">
              {cacheWriteWhy[pick]}
            </p>
          </article>

          <div className="mb-2 flex justify-center">
            <span className="font-mono text-[10px] tracking-wide text-[#8eb4c9] uppercase">
              ↓ пишет · своя сущность
            </span>
          </div>

          <div className="flex flex-col gap-2">
            {outgoingIntra.length === 0 ? (
              <p className="text-center text-[12px] text-[#6b8aa3]">
                {cell.fetchOwn
                  ? "запись своего слота — ответ GET на ячейке, не рамка"
                  : "нет исходящего ребра внутри сущности"}
              </p>
            ) : (
              <LinkStack
                links={outgoingIntra}
                pick={pick}
                pickLink={pickLink}
                onPickCell={onPickCell}
                onPickLink={onPickLink}
              />
            )}
          </div>
        </div>

        <div className="mx-auto mt-3 flex w-full max-w-lg flex-col gap-2">
          <p className="text-center font-mono text-[10px] tracking-wide text-[#737373] uppercase">
            пишет · чужие сущности
          </p>
          {outgoingCross.length === 0 ? (
            <p className="text-center text-[12px] text-[#555]">
              нет ребра в чужую сущность
            </p>
          ) : (
            <LinkStack
              links={outgoingCross}
              pick={pick}
              pickLink={pickLink}
              onPickCell={onPickCell}
              onPickLink={onPickLink}
            />
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-[#333] p-3 lg:flex-row">
        <div className="flex min-w-0 shrink-0 gap-2 overflow-x-auto lg:max-w-[28%] lg:flex-col">
          <p className="shrink-0 font-mono text-[10px] tracking-wide text-[#737373] uppercase">
            observer · отписка
          </p>
          {observers.length === 0 ? (
            <p className="min-w-[14rem] text-[12px] leading-5 text-[#737373]">
              0 observer. Ячейка может жить до gc, пока на неё никто не подписан
              (persist / запись из батча).
            </p>
          ) : (
            observers.map((row) => (
              <article
                key={row.id}
                className="min-w-[16rem] border border-[#333] bg-[#1f1f1f] px-2 py-2"
              >
                <p className="font-mono text-[11px] text-[#7dd3fc]">
                  {row.screen}
                </p>
                <p className="mt-1 text-[12px] leading-4 text-[#d4d4d4]">
                  {row.recipe}
                </p>
                {row.draft ? (
                  <p className="mt-1 font-mono text-[11px] leading-4 text-[#86efac]">
                    черновик · {row.draft}
                  </p>
                ) : null}
                <p className="mt-1 text-[11px] leading-4 text-[#a3a3a3]">
                  отписка: {row.unsub}
                </p>
                <p className="mt-0.5 font-mono text-[10px] text-[#737373]">
                  in-flight · {row.inflight}
                </p>
              </article>
            ))
          )}
        </div>
        <div className="min-w-0 flex-1 overflow-x-auto">
          <p className="mb-2 font-mono text-[10px] tracking-wide text-[#737373] uppercase">
            информер · чтение / запись
          </p>
          {selectedLink ? (
            <div>
              <p
                className={cn(
                  "font-mono text-[11px] uppercase tracking-wide",
                  selectedLink.dir === "write"
                    ? "text-[#f59e0b]"
                    : "text-[#86efac]",
                )}
              >
                {linkRole(pick, selectedLink)} · {selectedLink.rank}
              </p>
              <p className="mt-1 text-[12px] leading-5 text-[#d4d4d4]">
                {selectedLink.what}
              </p>
              {example ? (
                <DraftStepInformer example={example} />
              ) : (
                <p className="mt-2 text-[12px] leading-5 text-[#737373]">
                  для этого ребра таблиц примера нет
                </p>
              )}
            </div>
          ) : pickLink ? (
            <p className="text-[12px] leading-5 text-[#737373]">
              на схеме выделен XOR / узел вне атласа. таблицы информера — у
              чтений и записей ячеек.
            </p>
          ) : (
            <p className="text-[12px] leading-5 text-[#737373]">
              выберите чтение или запись на атласе или на схеме — здесь
              откроются таблицы информера.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
