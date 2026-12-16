[English](youtube-caption-extraction.md) | [Português (Brasil)](youtube-caption-extraction.pt-BR.md)

# YouTube metadata and caption prototype

This command queries the YouTube Data API v3 to obtain public metadata and list or download caption tracks. It uses only `GET` requests; it does not create, edit, or delete videos, captions, or metadata on YouTube.

## What the prototype does

- Accepts a journey playlist or a list of video IDs.
- Can populate YAML records with title, description, thumbnail, duration, publication date, playlist position, and video URL.
- Excludes videos without narration supplied through `--exclude-video-id`.
- Requests Desktop OAuth with PKCE and the `youtube.force-ssl` scope.
- Lists each video's existing tracks.
- Downloads a Portuguese track only when there is exactly one non-draft, failure-free candidate.
- Saves the raw VTT file unchanged and creates a separate JSON file with source, language, track ID, collection date, and SHA-256 hash.
- Does not replace any existing raw source for the same video.
- Reports videos without a Portuguese track, ambiguous tracks, and quota errors.

The script does not generate transcripts through speech recognition, translate tracks, or turn a transcript into editorial content. Missing or ambiguous tracks require review or manual retrieval through YouTube Studio. Human review remains necessary before using facts or dates in metadata and content.

Configure the local OAuth JSON path once. Keep the file outside the repository:

```powershell
[Environment]::SetEnvironmentVariable(
  'YOUTUBE_OAUTH_CLIENT_SECRETS',
  'C:\Users\user\AppData\Roaming\Google\youtube-desktop-client.json',
  'User'
)
$env:YOUTUBE_OAUTH_CLIENT_SECRETS = 'C:\Users\user\AppData\Roaming\Google\youtube-desktop-client.json'
```

A single preparation command accepts the playlist URL or ID, writes video metadata, and downloads available captions:

```powershell
pnpm youtube:prepare -- `
  --journey-id finland-2026 `
  --playlist-id "https://www.youtube.com/playlist?list=PLA8vGdq_0fiP_0AZsVpPN7kTaztdiR70V"
```

Individual video URLs may also be supplied:

```powershell
pnpm youtube:prepare -- `
  --journey-id finland-2026 `
  --video-id "https://youtu.be/<video-id-1>" `
  --video-id "https://www.youtube.com/watch?v=<video-id-2>"
```

Files are written to `metadata/videos/<journey-id>/`, and raw captions to `transcripts/journeys/<journey-id>/`. Existing metadata values and raw transcripts are preserved. The command requests browser OAuth authorization at startup; the token is not persisted and expires with the execution.

## One-time Google Cloud setup

1. Create or select a project in Google Cloud and enable the **YouTube Data API v3**.
2. Configure the OAuth consent screen. For personal use in testing, add the account that manages the channel as a test user.
3. Create an OAuth credential of type **Desktop app** and download the JSON.
4. Store that JSON outside the repository. It identifies the OAuth client and must not be committed. The program does not display its contents.

The requested consent is broad: `youtube.force-ssl` may allow viewing, editing, and deleting videos, ratings, comments, and captions. The prototype calls only listing and download methods. The credentials file and OAuth tokens must not be sent to chat or placed in Git.

OAuth access is interactive on every run. The access token remains only in process memory; offline access is not requested and no refresh token is stored. Each batch therefore requires a new authorization with Google.

## Finland: first batch

Videos 2 and 4 were confirmed by the owner to be music-only scenes without narration, so they are excluded. Videos 1, 3, 5, and 6 are expected to have narration; the existing raw source for video 1 is automatically preserved.

To query the Finland playlist as the first test, exclude videos 2 and 4, which have no narration. Video 1 already has a local raw source and will be preserved without a new query:

```powershell
pnpm youtube:prepare -- `
  --journey-id finland-2026 `
  --playlist-id PLA8vGdq_0fiP_0AZsVpPN7kTaztdiR70V `
  --exclude-video-id ioZ2A5aPBIk `
  --exclude-video-id Gw8IEGoNyLI
```

If a single Portuguese track is available, the program creates `transcripts/journeys/finland-2026/<video-id>.<idioma>.raw.vtt` and its corresponding `.source.json` file. If no track exists, the program reports the case without attempting to invent or generate a transcript.

IDs can also be provided directly with `--video-id`. For any playlist containing videos without narration, use `--exclude-video-id <id>`. Playlists larger than 30 videos are processed in runs with `--offset 0`, `--offset 30`, `--offset 60`, and so on. The offset counts items after exclusions.

## Run limit and quota

The program limits each run to 30 videos to reserve room under the standard quota. A `captions.list` call costs 50 units and each `captions.download` costs 200; listing and downloading one track per video uses up to 250 units. A larger playlist can be split into batches using `--offset`. If YouTube returns a quota error, already downloaded files are preserved; repeat the same offset so that those IDs are skipped, or export the remaining cases through Studio.

## Interpreting results

- `BAIXADO`: the raw VTT file and provenance sidecar were written.
- `SEM FAIXA PT`: the API returned no usable Portuguese track. For a narrated video, consider exporting through Studio or transcribing the original audio separately.
- `REVISÃO NECESSÁRIA`: there is more than one Portuguese track; none was selected automatically.
- `PRESERVADO`: a raw file already exists for that ID; nothing was overwritten.

Do not commit OAuth credentials, tokens, client files, or unreviewed content.
