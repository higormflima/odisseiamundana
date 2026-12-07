[English](video-metadata.md) | [Português (Brasil)](video-metadata.pt-BR.md)

# Video metadata

The `schemas/video.schema.json` contract defines the data for each YouTube video associated with a journey. It is a 0.1 draft and is validated with JSON Schema Draft 2020-12 and Ajv, just like the journey metadata.

Records are stored in `metadata/videos/<journey_id>/<video_id>.yaml`. The filename ID is the YouTube ID; `journey_id` links the video to its corresponding journey. The Astro `videoMetadata` collection loads these files so that MDX pages can reference them.

## Fields

- `video_id` and `journey_id` are the required identifiers.
- `playlist_id` and `playlist_position` record the video's source and position in the playlist.
- `title`, `description`, `thumbnail_url`, `duration_seconds`, and `video_published_at` store public video metadata. The publication date is not the journey date.
- `narration_status` distinguishes narration that is expected, present, absent, or still unknown.
- `caption_status` records whether captions are available, were not found, are not expected, or have not yet been checked.
- `transcript_files` points to existing raw sources in the repository. Sources remain immutable; reviews and corrections are kept in separate files.
- `provenance` records the source and verification state of the fields.

Unknown optional fields are omitted rather than filled with `null`. Titles, descriptions, and thumbnails describe the video; they must not be used as a source for journey dates. Those dates come from transcripts, according to the project rule.

Video metadata remains separate from the page's frontmatter and editorial body. The page can reference `youtube_video_id`, and Astro checks that the ID exists in the `videoMetadata` collection.
