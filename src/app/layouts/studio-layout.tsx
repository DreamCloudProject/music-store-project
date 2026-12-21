import { Outlet } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { LogoutButton, useAuthStore } from "@/features/auth";
import { HeaderSearch } from "@/widgets/header-search";
import { PlayerBar, usePlaybackStore } from "@/widgets/player-bar";
import { AppMobileNav, AppSidebar } from "@/widgets/sidebar";
import { prefetchTracksList } from "@/widgets/tracks-catalog";

import { trackProjectionService } from "../projection/track-projection-service";

async function prefetchFavoriteBodies(
  queryClient: ReturnType<typeof useQueryClient>,
) {
  try {
    await trackProjectionService(queryClient).ensureFavorites("prefetch");
  } catch {
    // Прогрев не блокирует навигацию; gate повторит проверку при открытии.
  }
}

export function StudioLayout() {
  const queryClient = useQueryClient();
  const username = useAuthStore((state) => state.session?.username);
  const navigationPrefetch = {
    onPrefetchHome: () => {
      void prefetchTracksList(queryClient, {
        search: "",
        artists: [],
        genres: [],
      });
    },
    onPrefetchMyTracks: () => {
      void prefetchFavoriteBodies(queryClient);
    },
  };
  const currentTrack = usePlaybackStore((state) => state.currentTrack);
  const queue = usePlaybackStore((state) => state.queue);
  const selectTrack = usePlaybackStore((state) => state.selectTrack);
  const dismiss = usePlaybackStore((state) => state.dismiss);

  useEffect(() => {
    // `/sign-in` живёт вне `_studio`, поэтому при переходе после login
    // StudioLayout монтируется уже с готовой сессией — прогреваем ids и missing тела здесь.
    if (!username) return;
    void prefetchFavoriteBodies(queryClient);
  }, [queryClient, username]);

  useEffect(
    () =>
      useAuthStore.subscribe((state, prev) => {
        if (prev.session && !state.session) {
          usePlaybackStore.getState().dismiss();
        }
      }),
    [],
  );

  return (
    <div className="flex min-h-screen bg-app-bg text-fg">
      <AppSidebar {...navigationPrefetch} />
      <main
        className={
          currentTrack
            ? "dark min-h-screen min-w-0 flex-1 bg-[#181818] pb-[77px] text-white"
            : "dark min-h-screen min-w-0 flex-1 bg-[#181818] text-white"
        }
      >
        <div className="mx-auto w-full max-w-[1240px] px-6 py-10">
          <header className="mb-[37px] flex items-center justify-between gap-4">
            <div className="w-full">
              <AppMobileNav {...navigationPrefetch} />
              <HeaderSearch />
            </div>
            <LogoutButton />
          </header>
          <Outlet />
        </div>

        {currentTrack ? (
          <PlayerBar
            track={currentTrack}
            queue={queue}
            onTrackChange={selectTrack}
            onDismiss={dismiss}
          />
        ) : null}
      </main>
    </div>
  );
}
