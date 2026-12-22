import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuthStore } from "@/features/auth";
import { MyTracksPage } from "@/pages/my-tracks";

import { trackProjectionService } from "../projection/track-projection-service";

export function FavoriteProjectionGate() {
  const queryClient = useQueryClient();
  const session = useAuthStore((state) => state.session);
  const service = trackProjectionService(queryClient);
  const projection = useQuery({
    queryKey: [
      "projection",
      "favorites",
      session?.username,
      service.getTelemetry().generation,
    ],
    enabled: Boolean(session),
    gcTime: 0,
    staleTime: 0,
    retry: false,
    queryFn: () => service.ensureFavorites(),
  });

  if (projection.data?.status === "ready") return <MyTracksPage />;

  const failed = projection.isError || projection.data?.status === "blocked";
  const partial = projection.data?.status === "partial";
  return (
    <section aria-busy={projection.isFetching}>
      <h1 className="mb-[49px] text-[3rem] font-semibold leading-[64px]">
        Мои треки
      </h1>
      <p role={failed ? "alert" : "status"} className="mt-6 text-white/50">
        {failed
          ? "Не удалось загрузить избранное"
          : partial
            ? "Не все избранные треки получены. Полнота пока не подтверждена."
            : "Подготавливаем избранные треки"}
      </p>
      {failed || partial ? (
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
