import "array.prototype.tosorted/auto";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import {
  defaultShouldDehydrateQuery,
  QueryClient,
} from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { RouterProvider } from "@tanstack/react-router";
import { AsyncQueuer } from "@tanstack/pacer";
import { del, get, set } from "idb-keyval";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { setupWorker, type StartOptions } from "msw/browser";

import { useAuthStore } from "@/features/auth";
import { applyTheme, syncThemeFromSystem } from "@/shared/lib";
import { isCatalogTracksParams } from "@/widgets/tracks-catalog";

import { handlers } from "./tests";
import { router } from "./router";
import "./styles/index.css";

applyTheme();

const worker = setupWorker(...handlers);

const enableMsw = import.meta.env.VITE_ENABLE_MSW === "true";
let mswStarted = false;

const mswRestartQueue = new AsyncQueuer<StartOptions | null>(
  async (options) => {
    if (!enableMsw) return;
    const controlling = Boolean(navigator.serviceWorker?.controller);
    if (mswStarted && controlling) return;
    try {
      await worker.start(
        options ??
          ({
            onUnhandledRequest: "bypass" as const,
            serviceWorker: {
              url: new URL(
                "mockServiceWorker.js",
                new URL(import.meta.env.BASE_URL, location.origin),
              ).href,
            },
            quiet: true,
          } satisfies StartOptions),
      );
      mswStarted = true;
    } catch (error) {
      mswStarted = false;
      // eslint-disable-next-line no-console -- MSW startup diagnostics
      console.error("MSW failed to start", error);
    }
  },
  {
    key: "msw-restart",
    concurrency: 1,
    maxSize: 1,
    started: true,
    throwOnError: false,
    getPriority: () => 0,
    asyncRetryerOptions: {
      maxAttempts: 2,
      backoff: "fixed",
      baseWait: 0,
    },
  },
);

mswRestartQueue.addItem(null);
await mswRestartQueue.flush(1);

globalThis.addEventListener("focus", () => mswRestartQueue.addItem(null));
document.addEventListener(
  "visibilitychange",
  () => document.visibilityState === "visible" && mswRestartQueue.addItem(null),
);

window
  .matchMedia("(prefers-color-scheme: dark)")
  .addEventListener("change", () => syncThemeFromSystem());

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
    },
  },
});

const persister =
  import.meta.env.MODE === "test"
    ? {
        persistClient: async () => {},
        restoreClient: async () => undefined,
        removeClient: async () => {},
      }
    : createAsyncStoragePersister({
        key: "music-store:rq",
        storage: {
          getItem: async (key) => (await get<string>(key)) ?? null,
          setItem: async (key, value) => {
            await set(key, value);
          },
          removeItem: async (key) => {
            await del(key);
          },
        },
      });

function isPublicPersistQuery(queryKey: readonly unknown[]) {
  const [root, kind, params] = queryKey;
  if (root === "tracks" && kind === "byId") return true;
  if (root === "tracks" && kind === "indexes") return true;
  if (root === "tracks" && kind === "list") {
    return isCatalogTracksParams(params);
  }
  if (root === "playlists") return true;
  if (root === "track-filters") return queryKey[2] !== "potential";
  return false;
}

useAuthStore.subscribe((state, prev) => {
  if (prev.session && !state.session) {
    void queryClient.cancelQueries();
    queryClient.clear();
    void persister.removeClient();
  }
});

window.resetMusicStoreCache = () => {
  void queryClient.cancelQueries();
  queryClient.clear();
  void persister.removeClient();
  sessionStorage.removeItem("msw-favorites");
  try {
    localStorage.removeItem(
      `music-store:catalog:docs:${import.meta.env.VITE_API_BASE_URL}`,
    );
  } catch {
    // private mode
  }
};

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: 1000 * 60 * 30,
        buster: "public-v5",
        dehydrateOptions: {
          shouldDehydrateQuery: (query) =>
            defaultShouldDehydrateQuery(query) &&
            isPublicPersistQuery(query.queryKey),
        },
      }}
    >
      <RouterProvider router={router} />
    </PersistQueryClientProvider>
  </StrictMode>,
);
