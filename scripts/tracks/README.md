# Track catalog for MSW

CSV (TidyTuesday `spotify_songs.csv`) лежит в `.cursor/spotify_songs.csv` — каталог `.cursor/` в gitignore.

```bash
npm run tracks:generate
```

Пишет `public/tracks.json`, `public/tracks.sample.json` и `public/playlists.json`.
Плейлисты: три канонических + 77 из `playlist_name` CSV (топ по числу треков в каталоге).
Если CSV нет, скрипт качает его в `.cursor/spotify_songs.csv`.
