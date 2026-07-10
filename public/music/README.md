# public/music

Drop audio files you **own or are licensed to use** here (royalty-free,
Creative Commons with attribution, purchased licence, or your own recordings).

Then reference them in `src/lib/music/playlist.ts`:

```ts
{ id: "aurora", title: "Aurora", artist: "House Sessions",
  artwork: "https://…/cover.jpg", provider: "local", src: "/music/aurora.mp3" }
```

The default playlist expects: `aurora.mp3`, `noir-velvet.mp3`, `gold-hour.mp3`
(rename/replace freely). No API key, no SDK — the file plays directly.

## Legal note
Only add music you have the right to stream on your site. Do **not** add ripped
YouTube/Spotify audio. Good sources: Epidemic Sound, Artlist, Uppbeat, the
YouTube Audio Library (download + licence), or Free Music Archive (check each
track's licence).
