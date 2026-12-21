/**
 * Заглушка для `web-worker`: elkjs резолвит пакет статически, хотя сам
 * использует его только по `options.workerUrl` (в проекте не задан) и умеет
 * падать в non-web-worker режим. Бандлер иначе роняет сборку.
 */

export default class WorkerStub {
  constructor() {
    throw new Error("web-worker не установлен: elkjs работает без web worker");
  }
}
