import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams, useSearch } from "@tanstack/react-router";

import { useAuthStore } from "@/features/auth";
import { TracksPage } from "@/pages/tracks";

import { trackProjectionService } from "../projection/track-projection-service";

export function PlaylistProjectionGate() {
  const queryClient = useQueryClient();
  const session = useAuthStore((state) => state.session);
  const { playlistId } = useParams({ from: "/_studio/playlist/$playlistId" });
  const { search } = useSearch({ from: "/_studio/playlist/$playlistId" });
  const service = trackProjectionService(queryClient);
  const projection = useQuery({
    queryKey: [
      "projection",
      "playlist",
      playlistId,
      search.trim(),
      session?.username,
      service.getTelemetry().generation,
    ],
    enabled: Boolean(session),
    gcTime: 0,
    staleTime: 0,
    retry: false,
    queryFn: () => service.ensurePlaylist(playlistId, search),
  });

  if (projection.data?.status === "ready") return <TracksPage />;

  const failed = projection.isError || projection.data?.status === "blocked";
  return (
    <section aria-busy={projection.isFetching}>
      <h1 className="mb-[49px] text-[3rem] font-semibold leading-[64px]">
        Плейлист
      </h1>
      <p role={failed ? "alert" : "status"} className="mt-6 text-white/50">
        {failed
          ? "Не удалось подготовить плейлист"
          : "Подготавливаем первую страницу плейлиста"}
      </p>
      {failed || projection.data?.status === "partial" ? (
        <button
          type="button"
          className="mt-3 underline"
          disabled={projection.isFetching}
          onClick={() => void projection.refetch()}
        >
          Повторить загрузку
        </button>
      ) : null}
    </section>
  );
}
