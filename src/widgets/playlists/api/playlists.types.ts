/** UI/домен: плейлист (= CMS Product в category `playlists`, не Product-артист). */
export interface Playlist {
  id: string;
  title: string;
  /** SKU.id треков плейлиста (CMS Product.skuIds). */
  skuIds: string[];
}

export type PlaylistsResponse = Playlist[];

export interface PlaylistsPageResponse {
  items: Playlist[];
  nextOffset: number | null;
}

export interface FetchPlaylistsPageInput {
  offset: number;
  limit: number;
  id?: string;
}

export interface ParsedPlaylistsRequest {
  offset: number;
  limit: number;
  catalogAll: boolean;
  id?: string;
}
