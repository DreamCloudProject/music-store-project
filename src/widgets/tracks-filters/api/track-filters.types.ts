export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterOptionsPageResponse {
  items: FilterOption[];
  nextOffset: number | null;
}

export type TrackFilterKind = "artists" | "genres";

export interface FetchTrackFilterPageInput {
  kind: TrackFilterKind;
  offset: number;
  limit: number;
}

export interface ParsedTrackFiltersRequest {
  attributeId: string;
  offset: number;
  limit: number;
  catalogAll: boolean;
}
