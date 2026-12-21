import { cn } from "@/shared/lib";

import {
  cacheCells,
  persistAudienceLabel,
  persistCaption,
  persistCriterion,
  persistDocumentLabel,
  cacheCell,
  fetchCriterion,
  fetchKindLabel,
  writeCriterion,
  writeFanoutOf,
  cacheWriteWhy,
  persistViaOf,
} from "../ui/cache-graph-model";

export function QueryCacheManifest() {
  return (
    <section className="mb-8 border border-[#333] bg-[#161616]">
      <div className="border-b border-[#333] px-3 py-2">
        <h2 className="text-[11px] font-semibold tracking-[0.12em] text-[#737373] uppercase">
          Манифест надстройки
        </h2>
        <p className="mt-1 max-w-4xl text-[12px] leading-5 text-[#a3a3a3]">
          TanStack Query даёт cache, observer, persist, notify — это видно в
          devtools. Здесь надстройка направляет их в русла: что писать на диск,
          что считать каноном, что оставить RAM. Критерий вводим явно, вердикт
          на ячейке, предсказание — куда ещё применить. Не экспертиза «из
          воздуха».
        </p>
      </div>

      <div className="px-3 py-3">
        <h3 className="font-mono text-[12px] text-[#7dd3fc]">
          1. {persistCriterion.title}
        </h3>
        <p className="mt-1 text-[12px] leading-5 text-[#d4d4d4]">
          {persistCriterion.capability}{" "}
          <span className="text-[#a3a3a3]">Русло:</span> {persistCriterion.rut}
        </p>
        <div className="mt-3 grid gap-2 md:grid-cols-3">
          {persistCriterion.checks.map((check) => (
            <article
              key={check.id}
              className="border border-[#333] bg-[#1f1f1f] px-2 py-2"
            >
              <h4 className="font-mono text-[11px] text-[#86efac]">
                {check.title}
              </h4>
              <p className="mt-1 text-[12px] leading-5 text-[#d4d4d4]">
                {check.body}
              </p>
            </article>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {persistCriterion.ranks.map((rank) => (
            <p
              key={rank.id}
              className="border border-[#2a2a2a] px-2 py-1 text-[11px] leading-4 text-[#a3a3a3]"
            >
              <span className="font-mono text-[#7dd3fc]">{rank.id}</span>
              {" · "}
              {rank.body}
            </p>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto border-t border-[#333]">
        <table className="w-full min-w-[720px] border-collapse text-left font-mono text-[11px]">
          <thead className="bg-[#2a2a2a] text-[#a3a3a3]">
            <tr>
              {[
                "ячейка",
                "аудитория",
                "документ",
                "persist",
                "как читать",
                "вердикт",
              ].map((h) => (
                <th key={h} className="px-3 py-2 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cacheCells.map((row) => {
              const viaId = persistViaOf(row.id);
              const via = viaId ? cacheCell(viaId) : undefined;
              return (
                <tr
                  key={row.id}
                  className="border-t border-[#333] bg-[#1f1f1f]"
                >
                  <td className="px-3 py-2 text-[#ededed]">{row.short}</td>
                  <td className="px-3 py-2 text-[#a3a3a3]">
                    {persistAudienceLabel[row.audience]}
                  </td>
                  <td className="px-3 py-2 text-[#a3a3a3]">
                    {persistDocumentLabel[row.document]}
                  </td>
                  <td
                    className={cn(
                      "px-3 py-2",
                      row.persistOwn ? "text-[#86efac]" : "text-[#737373]",
                    )}
                  >
                    {persistCaption(row)}
                  </td>
                  <td className="px-3 py-2 text-[#7dd3fc]">
                    {row.persistOwn
                      ? via
                        ? `полуканон своего ключа · полнота ← ${via.short}`
                        : "полуканон своего ключа"
                      : via
                        ? `нет · тянет ${via.short}`
                        : "неканон / нет слота"}
                  </td>
                  <td className="max-w-[22rem] px-3 py-2 font-sans text-[11px] leading-4 text-[#737373]">
                    {row.persistWhy}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="border-t border-[#333] px-3 py-3">
        <p className="mb-2 font-mono text-[10px] tracking-wide text-[#737373] uppercase">
          предсказание по тому же критерию
        </p>
        <ul className="flex flex-col gap-1 text-[12px] leading-5 text-[#d4d4d4]">
          {persistCriterion.predict.map((row) => (
            <li key={row} className="border-l-2 border-[#333] pl-2">
              {row}
            </li>
          ))}
        </ul>
      </div>

      <div className="border-t border-[#333] px-3 py-3">
        <h3 className="font-mono text-[12px] text-[#7dd3fc]">
          2. {fetchCriterion.title}
        </h3>
        <p className="mt-1 text-[12px] leading-5 text-[#d4d4d4]">
          {fetchCriterion.capability}{" "}
          <span className="text-[#a3a3a3]">Русло:</span> {fetchCriterion.rut}
        </p>
        <div className="mt-3 grid gap-2 md:grid-cols-3">
          {fetchCriterion.checks.map((check) => (
            <article
              key={check.id}
              className="border border-[#333] bg-[#1f1f1f] px-2 py-2"
            >
              <h4 className="font-mono text-[11px] text-[#86efac]">
                {check.title}
              </h4>
              <p className="mt-1 text-[12px] leading-5 text-[#d4d4d4]">
                {check.body}
              </p>
            </article>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {fetchCriterion.ranks.map((rank) => (
            <p
              key={rank.id}
              className="border border-[#2a2a2a] px-2 py-1 text-[11px] leading-4 text-[#a3a3a3]"
            >
              <span className="font-mono text-[#7dd3fc]">{rank.id}</span>
              {" · "}
              {rank.body}
            </p>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto border-t border-[#333]">
        <table className="w-full min-w-[720px] border-collapse text-left font-mono text-[11px]">
          <thead className="bg-[#2a2a2a] text-[#a3a3a3]">
            <tr>
              {["ячейка", "тип", "свой GET", "в конусе", "почему тип"].map(
                (h) => (
                  <th key={h} className="px-3 py-2 font-medium">
                    {h}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {cacheCells.map((row) => (
              <tr key={row.id} className="border-t border-[#333] bg-[#1f1f1f]">
                <td className="px-3 py-2 text-[#ededed]">{row.short}</td>
                <td className="px-3 py-2 text-[#7dd3fc]">
                  {fetchKindLabel[row.fetchKind]}
                </td>
                <td
                  className={
                    row.fetchOwn
                      ? "px-3 py-2 text-[#86efac]"
                      : "px-3 py-2 text-[#737373]"
                  }
                >
                  {row.fetchOwn ? "да" : "нет"}
                </td>
                <td className="px-3 py-2 text-[#a3a3a3]">
                  {row.fetchOwn ? "только если путь чужой" : "да, не свой GET"}
                </td>
                <td className="max-w-[24rem] px-3 py-2 font-sans text-[11px] leading-4 text-[#737373]">
                  {row.fetchWhy}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="border-t border-[#333] px-3 py-3">
        <p className="mb-2 font-mono text-[10px] tracking-wide text-[#737373] uppercase">
          предсказание по тому же критерию
        </p>
        <ul className="flex flex-col gap-1 text-[12px] leading-5 text-[#d4d4d4]">
          {fetchCriterion.predict.map((row) => (
            <li key={row} className="border-l-2 border-[#333] pl-2">
              {row}
            </li>
          ))}
        </ul>
      </div>

      <div className="border-t border-[#333] px-3 py-3">
        <h3 className="font-mono text-[12px] text-[#7dd3fc]">
          3. {writeCriterion.title}
        </h3>
        <p className="mt-1 text-[12px] leading-5 text-[#d4d4d4]">
          {writeCriterion.capability}{" "}
          <span className="text-[#a3a3a3]">Русло:</span> {writeCriterion.rut}
        </p>
        <div className="mt-3 grid gap-2 md:grid-cols-3">
          {writeCriterion.checks.map((check) => (
            <article
              key={check.id}
              className="border border-[#333] bg-[#1f1f1f] px-2 py-2"
            >
              <h4 className="font-mono text-[11px] text-[#86efac]">
                {check.title}
              </h4>
              <p className="mt-1 text-[12px] leading-5 text-[#d4d4d4]">
                {check.body}
              </p>
            </article>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {writeCriterion.ranks.map((rank) => (
            <p
              key={rank.id}
              className="border border-[#2a2a2a] px-2 py-1 text-[11px] leading-4 text-[#a3a3a3]"
            >
              <span className="font-mono text-[#7dd3fc]">{rank.id}</span>
              {" · "}
              {rank.body}
            </p>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto border-t border-[#333]">
        <table className="w-full min-w-[720px] border-collapse text-left font-mono text-[11px]">
          <thead className="bg-[#2a2a2a] text-[#a3a3a3]">
            <tr>
              {["ячейка", "свой слот", "fan-out", "вердикт"].map((h) => (
                <th key={h} className="px-3 py-2 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cacheCells.map((row) => {
              const fanout = writeFanoutOf(row.id);
              return (
                <tr
                  key={row.id}
                  className="border-t border-[#333] bg-[#1f1f1f]"
                >
                  <td className="px-3 py-2 text-[#ededed]">{row.short}</td>
                  <td
                    className={
                      row.fetchOwn
                        ? "px-3 py-2 text-[#86efac]"
                        : "px-3 py-2 text-[#737373]"
                    }
                  >
                    {row.fetchOwn ? "ответ GET" : "нет"}
                  </td>
                  <td className="px-3 py-2 text-[#7dd3fc]">
                    {fanout.length
                      ? fanout
                          .map((id) => cacheCell(id)?.short ?? id)
                          .join(" · ")
                      : "—"}
                  </td>
                  <td className="max-w-[24rem] px-3 py-2 font-sans text-[11px] leading-4 text-[#737373]">
                    {cacheWriteWhy[row.id]}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="border-t border-[#333] px-3 py-3">
        <p className="mb-2 font-mono text-[10px] tracking-wide text-[#737373] uppercase">
          предсказание по тому же критерию
        </p>
        <ul className="flex flex-col gap-1 text-[12px] leading-5 text-[#d4d4d4]">
          {writeCriterion.predict.map((row) => (
            <li key={row} className="border-l-2 border-[#333] pl-2">
              {row}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
