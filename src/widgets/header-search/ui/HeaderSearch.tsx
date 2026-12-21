import { Debouncer } from "@tanstack/pacer";
import { useMatch, useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type SubmitEvent } from "react";

import { SearchField } from "@/shared/ui/search-field";

const emptyCatalogSearch = {
  search: "",
  artists: [] as string[],
  genres: [] as string[],
  year: undefined as string | undefined,
};

export function HeaderSearch() {
  const navigate = useNavigate();
  const catalogMatch = useMatch({ from: "/_studio/", shouldThrow: false });
  const playlistMatch = useMatch({
    from: "/_studio/playlist/$playlistId",
    shouldThrow: false,
  });
  const myTracksMatch = useMatch({
    from: "/_studio/my-tracks",
    shouldThrow: false,
  });
  const catalogSearch = useSearch({ from: "/_studio/", shouldThrow: false });
  const playlistSearch = useSearch({
    from: "/_studio/playlist/$playlistId",
    shouldThrow: false,
  });
  const myTracksSearch = useSearch({
    from: "/_studio/my-tracks",
    shouldThrow: false,
  });
  const catalogLikeSearch = playlistMatch ? playlistSearch : catalogSearch;
  const urlSearch =
    (myTracksMatch ? myTracksSearch?.search : catalogLikeSearch?.search) ?? "";
  const [search, setSearch] = useState(urlSearch);
  const trimmed = useMemo(() => search.trim(), [search]);
  const lastSearchRef = useRef(urlSearch);
  const armedRef = useRef(urlSearch);
  const debounceRef = useRef<Debouncer<(value: string) => void> | null>(null);
  const hasCommittedRef = useRef(false);
  const typingPushedRef = useRef(false);

  useEffect(() => {
    debounceRef.current?.cancel();
    debounceRef.current = new Debouncer(
      (value: string) => {
        lastSearchRef.current = value;
        const preserveCommitted =
          hasCommittedRef.current && !typingPushedRef.current;
        if (preserveCommitted) typingPushedRef.current = true;
        const replace = !preserveCommitted;
        if (myTracksMatch) {
          void navigate({
            to: "/my-tracks",
            search: { search: value },
            replace,
          });
          return;
        }
        if (playlistMatch) {
          void navigate({
            to: "/playlist/$playlistId",
            params: { playlistId: playlistMatch.params.playlistId },
            search: {
              ...emptyCatalogSearch,
              ...playlistSearch,
              search: value,
            },
            replace,
          });
          return;
        }
        void navigate({
          to: "/",
          search: {
            ...emptyCatalogSearch,
            ...catalogSearch,
            search: value,
          },
          replace,
        });
      },
      { wait: 400, key: "header-search-url" },
    );
    return () => {
      debounceRef.current?.cancel();
      debounceRef.current = null;
    };
  }, [catalogSearch, myTracksMatch, navigate, playlistMatch, playlistSearch]);

  useEffect(() => {
    if (urlSearch === lastSearchRef.current) return;
    lastSearchRef.current = urlSearch;
    armedRef.current = urlSearch;
    setSearch(urlSearch);
  }, [urlSearch]);

  useEffect(() => {
    if (trimmed.length === 0) {
      debounceRef.current?.cancel();
      lastSearchRef.current = "";
      armedRef.current = "";
      if (myTracksMatch) {
        if (!(myTracksSearch?.search ?? "")) return;
        void navigate({
          to: "/my-tracks",
          search: { search: "" },
          replace: true,
        });
        return;
      }
      if (playlistMatch) {
        if (!(playlistSearch?.search ?? "")) return;
        void navigate({
          to: "/playlist/$playlistId",
          params: { playlistId: playlistMatch.params.playlistId },
          search: {
            ...emptyCatalogSearch,
            ...playlistSearch,
            search: "",
          },
          replace: true,
        });
        return;
      }
      if (!catalogMatch || !(catalogSearch?.search ?? "")) return;
      void navigate({
        to: "/",
        search: {
          ...emptyCatalogSearch,
          ...catalogSearch,
          search: "",
        },
        replace: true,
      });
      return;
    }
    if (armedRef.current === trimmed) return;
    armedRef.current = trimmed;
    debounceRef.current?.maybeExecute(trimmed);
  }, [
    catalogMatch,
    catalogSearch,
    myTracksMatch,
    myTracksSearch?.search,
    playlistMatch,
    playlistSearch,
    trimmed,
    navigate,
  ]);

  const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    debounceRef.current?.cancel();
    hasCommittedRef.current = true;
    typingPushedRef.current = false;
    lastSearchRef.current = search.trim();
    armedRef.current = lastSearchRef.current;
    setSearch(lastSearchRef.current);
    if (myTracksMatch) {
      void navigate({
        to: "/my-tracks",
        search: { search: lastSearchRef.current },
        replace: false,
      });
      return;
    }
    if (playlistMatch) {
      void navigate({
        to: "/playlist/$playlistId",
        params: { playlistId: playlistMatch.params.playlistId },
        search: {
          ...emptyCatalogSearch,
          ...playlistSearch,
          search: lastSearchRef.current,
        },
        replace: false,
      });
      return;
    }
    void navigate({
      to: "/",
      search: {
        ...emptyCatalogSearch,
        ...catalogSearch,
        search: lastSearchRef.current,
      },
      replace: false,
    });
  };

  return (
    <form
      className="flex-1 flex max-w-[1200px]"
      role="search"
      onSubmit={handleSubmit}
    >
      <SearchField
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        iconButtonProps={{
          type: "submit",
          "aria-label": "Искать",
        }}
        className="text-white placeholder:text-[#4e4e4e] border-[#4e4e4e] hover:shadow-[inset_0_-1px_0_0_#4e4e4e] focus-visible:shadow-[inset_0_-1px_0_0_#4e4e4e]"
      />
    </form>
  );
}
