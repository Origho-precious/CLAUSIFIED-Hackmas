# CLAUSIFIED

Frame 37 exposed an email for 42 milliseconds. CLAUSIFIED caught it.

[Try the interactive demo](https://clausified-demo.fly.dev/) · [Watch the 36-second walkthrough](demo/Walkthrough.mp4) · [English captions](demo/Walkthrough.srt)

I built CLAUSIFIED for Fly.io Hack-mas. It’s a personal video redaction agent that runs on a private Fly.io Sprite. It scans the screen, finds sensitive speech in a Deepgram transcript and remembers what you want to hide from each audience. Review the edits before sharing the finished MP4.

## Try it in a minute

1. The [public demo](https://clausified-demo.fly.dev/) opens on **frame 37**. Check frames 36 and 38, then return to 37 and switch to **Protected**.
2. Choose **Privacy memory**. I saved a rule to hide “Preview environment” from clients and the public, reloaded the studio and opened a recording from Box. Switch between **Public** and **Internal** to see what changed at the same instant.
3. Choose **Spoken name** and play the sentence in each version. The agent picked up “Snowfall” from the transcript without me supplying the name.
4. Open **Export checks**. The Public cut of the Box recording has five masks covering 200 frames. The Internal cut has one covering 72 frames. Both mute the project name. The checks verify the requested edits. Watch for anything the scan missed.
5. Try **Moving PIN** to see one selection follow a moving card, or **API key** to compare the hidden key with the readable region.

The walkthrough uses captures of the working studio with processing waits shortened. The examples play fictional recordings and their exports. The public site has no access to connected accounts or the private studio API.

## Try your own video

Open the [browser editor](https://clausified-demo.fly.dev/#try) in a browser with WebCodecs. Choose or drop a browser-playable MP4, MOV or WebM up to 60 seconds, 64 MiB and 1080p. H.264 MP4 works best.

1. Optionally enter a phrase, then choose **Scan video**. The English text scanner also looks for emails, credentials, amounts and phone numbers. It samples twice a second and can miss brief or moving details.
2. Select a match to jump to its first appearance. Compare **Original** and **Masked**, remove unwanted masks or drag on the video to add one. Masks cover fixed areas for the whole clip. Rescanning replaces suggestions and keeps manual masks.
3. Choose **Export silent video**. Review the rendered copy before downloading. The editor creates an MP4 or WebM with no audio track. For speech scanning, audience rules and tracking, run the private studio.

The browser loads Tesseract.js, its English model and Mediabunny from the static site. It processes the file in the tab. Removing the video releases the preview and export URLs. The static server accepts only GET and HEAD requests.

## Verify the demo independently

After local setup, run `.venv/bin/python -m unittest discover -s tests -p test_showcase.py`. This decodes the published MP4s in [demo/exports](demo/exports), checks the requested masks and mutes, compares SHA-256 digests and tests both moving cards against known positions. No account or API key is needed.

The public viewer builds separately with `npm run build:demo`. To preview it, run `docker build -t clausified-viewer deploy/demo` and `docker run --rm -p 127.0.0.1:8146:8080 clausified-viewer`, then visit [the viewer](http://127.0.0.1:8146). Only the files emitted into `deploy/demo/site` are served. The normal studio build still goes to `dist`.

## Run locally

React, TypeScript, Tailwind CSS and Vite power the interface. FastAPI runs Tesseract and FFmpeg on the same host.

Use Node 24, Python 3.12, uv, FFmpeg with libx264, ffprobe and Tesseract with English data.

```sh
npm ci
uv venv --python 3.12
uv pip install -r requirements-dev.txt
npm run build
npm start
```

Open [the studio](http://127.0.0.1:8137). For frontend development run `npm run dev` alongside the API. Restart the API after Python changes.

The bundled 20-second walkthrough has fictional data and five preset findings. Choose **Scan sample** to analyze the same recording with OCR, or **New video** to supply another clip. Pick the audience first, since changing presets replaces individual choices. Compare the preview, toggle findings, render, watch the actual MP4, then download it.

## Privacy memory

Open **Memory** and add a private name and optional aliases. Public always masks matches. Client and Internal are selected by default. A saved rule can add protection to a built-in match, and a one-time phrase still applies to every audience. Changing a rule affects future scans. Review switches apply to the current clip only.

Try saving **Aurora** with the alias **Preview environment** and uncheck Internal. Reload and choose **Scan sample**. The saved phrase appears around 00:09–00:14. Switch from Public to Internal to see the difference, then forget the test rule. The bundled preset preview skips scanning.

- Scans compare whole tokens, ignoring case and separators. With Deepgram enabled, a phrase such as “the project is called Snowfall” can identify the next word as a project name and flag it throughout the clip, including earlier mentions and OCR. This heuristic can overmatch, miss transcription errors or catch only the first word of a longer name. Inferred names are discarded after scanning.
- Only explicitly saved rules persist. The app keeps a random access key in browser local storage per origin. The local studio, tunnel and private Sprite URL each have separate profiles. Anyone using the same browser profile can read or change these rules. Use **Forget** before clearing browser data to remove stored rules. Losing the browser key leaves those rules on the server.
- SQLite stores the rules in plain text under `.data` locally or `/home/sprite/clausified/data` on the Sprite, outside releases. Set `CLAUSIFIED_DATA_DIR` to override the path. Server administrators can read this data. Avoid saving credentials or actual secret keys. There is no automatic sync across devices.
- One-time phrases clear when the upload dialog closes. Neither the rule list nor inferred names are sent to a model or vector database. Opting into speech scanning still sends the clip's audio to Deepgram.

## Catch a brief exposure

Choose **New video → Scan a one-frame email**. The fictional email appears at 1.500 seconds, for one frame out of 72. Select the finding, compare Original and Protected, then step one frame in either direction. The demo runs real OCR. It has no audio.

The scanner keeps a sample every second. It compares small grayscale images of consecutive frames, then uses OCR on up to 24 additional frames from changes between those samples. The footer reports the extra frames checked and any changes skipped due to the limit. If reliable timestamps are unavailable, scanning falls back to one frame per second. A “Spotted at” finding jumps to the detected frame. Its mask extends 120 ms on either side of the brief screen state. Drafts and reports retain timing and counts without storing the detected text.

## Inspect a frame

Use **Previous frame** and **Next frame** in the edit bar or mask editor. Stepping pauses playback. The readout shows the frame number and presentation time. Moving masks stay within the interval, including the last visible frame before a cut. **Use playhead** keeps up to six decimal places.

A fresh scan reads actual presentation timestamps for variable-rate videos. Both bundled demos use their known rates. Clips with invalid timing, more than 12,000 frames or older drafts without timestamps still support scrubbing. Browser seeking and previews are approximate. Inspect the final MP4.

## Correct a missed detail

1. Pause the video and choose **Add mask**. Drag across the detail or tap to center the rectangle. Drag the rectangle to move it. With the rectangle focused, use the arrow keys for one source pixel or hold Shift to move ten. You can also enter the position and size in pixels.
2. Set start and end times in seconds or scrub the preview and choose **Use playhead**. Use **Moving** for details that change position or size. Choose **Add mute** for a spoken detail. The timing preview is silent. Review the result in the main player. An enabled full-track mute still silences the entire recording.
3. Choose the pencil beside a manual finding to adjust or remove it. Saving an edit enables it. Audience changes restore manual edits for every audience. Disabled edits appear in the exposure review like any other finding.
4. **Undo** and **Redo** retain up to 40 changes for the current clip. Loading a clip or reloading the page clears this history. Manual edits never enter privacy memory.

Visual masks need at least 0.25 seconds and mutes need 0.05 seconds. The renderer pads mutes by 0.1 seconds on each side. The editor supports up to 300 findings including automatic detections.

## Follow a moving detail

Choose **New video → Try tracking a moving PIN** to open a fictional six-second clip with the initial rectangle already drawn. Choose **Track subject**, watch the right-hand card, then adjust any position and save. The left card remains visible for comparison.

For your own clip, draw around a distinctive detail at the start of a 0.25–12 second interval. Tracking uses a local search on the processing server, samples at 24 Hz, and suggests up to 12 padded positions. It works best for steady translations. Similar patterns, rotation, zoom, cuts, and occlusion can break tracking. A lost match leaves the old path intact. Review the preview and exported clip, even on success. **Restore previous path** discards the suggestion before saving.

### Recover a lost subject

When the tracker loses a distinct match, the editor pauses at the failed sample with the last known rectangle. Draw around the same detail again or adjust the pixel fields, then choose **Retry tracking**. You can correct up to four samples per attempt. A retry keeps positions on both sides of each correction. If the subject is hidden, choose **Keep original path** and split the interval into shorter masks. A correction is never applied on its own. The full suggestion still needs your review before saving.

### Place positions manually

1. In **Add mask**, set the interval and place the first rectangle. Choose **Moving** to jump to the end. Drag or resize the rectangle over the same detail.
2. Scrub **Mask path** to any point where the subject turns or changes size. Move or redraw the rectangle to add a keyframe, or choose **Add keyframe** and enter its pixel values. A diamond marks each position. Select a diamond to adjust it. **Remove point** removes an intermediate position.
3. Use **Preview path** to watch the interval silently. Each edge moves in a straight line between keyframes. Check coverage and add points as needed. Use separate masks across scene cuts.
4. Apply the mask and review the protected playback. The pencil reopens the path. Changing the interval retimes positions proportionally. Saving in **Fixed** mode keeps only the starting rectangle.

Each mask supports 12 positions including its endpoints. The clip supports up to 300 positions beyond the starting rectangles. Neighboring keyframes must be at least 0.01 seconds apart. The report includes counts and timing without rectangle coordinates.

## Save and resume a review

Open **Draft → Save draft**. One optional draft lives in this browser on this origin. It includes the source fingerprint, duration, dimensions, audio flag, edit categories, timing, frame timestamps when available, positions, audience, switches, selected finding and playhead. It omits the source file, filename, transcripts, phrases, undo history and export. Anyone with access to this browser profile may see the saved metadata. Delete the draft when finished.

After a reload, choose **Draft**, select the same original locally or from Box, then **Resume draft**. Built-in demos reload automatically. The file must match the saved SHA-256 fingerprint, even if its name matches. Resuming skips OCR and speech processing. Changes to privacy memory since saving only apply to new scans. Review disabled protections before exporting.

## Export checks

1. Try **Client → Export video** on the bundled sample. The phone number is exposed by this preset. Choose **Review** to jump to it. A disabled protection can also come from a manual switch. Choose **Protect all** to restore every edit or explicitly acknowledge the listed exposures before rendering.
2. Choose **Render MP4**. The server decodes the rendered MP4 and checks the inside of every enabled mask on every covered frame. It uses the actual frame timestamps and counts overlapping frames once in the receipt. To tolerate compression noise it ignores up to four edge pixels and allows up to 0.5% bright pixels in the interior. This verifies mask placement against the requested path. Review the full clip for missed content and tracking drift. It checks the decoded stereo sound over each muted interval for near-silence. A failed check withholds the MP4. If a scan found nothing, the editor warns that the export has no redactions.
3. Watch the result before downloading or saving to Box. These checks cannot establish that the scanner found everything or that every frame is safe.
4. **Save report** downloads JSON with the audience, finding categories, times, mask and mute counts, intentionally exposed findings and the MP4's SHA-256 digest. It omits filenames, source text, transcripts and private phrases. Keep the report private if the categories or timings reveal sensitive information. The app does not send it to Box.

## Limits and privacy

- Use trusted, browser-playable video up to 64 MiB, 90 seconds and 1080p. H.264 MP4 with square pixels works best.
- Local mode processes files in temporary directories. Export resends the source to the same server. The server discards working files after each request. Review state stays in the page unless you explicitly save a browser draft.
- English OCR checks regular samples and selected changes and covers entire matching lines. It can miss short flashes, moving content, tiny text and unsupported formats. Scrubbing and playback overlays are approximate. Always inspect the rendered output.
- The Public preset enables all detected edits. Client reveals phone numbers. Internal also reveals email addresses and revenue. These are editing presets, not access controls.
- Without speech scanning, the whole audio track starts muted. Preset sample edits instead mute a scripted spoken phrase. Sweater mode changes the editor's appearance only.
- This development server has no authentication. Keep it private. There is no automatic publication or sharing.

## Private Sprite

For your own deployment, replace `your-organization` in `scripts/deploy.py` and the examples below with your Fly organization slug. Replace `your-clausified-demo` in `deploy/demo/fly.toml` with your own app name before deploying the separate public viewer.

The deployment target is the `clausified` Sprite in `your-organization`. Its URL requires Fly authentication as an organization admin. The backend alone does not authenticate users. Do not expose it publicly. Admins who can run this studio can use the granted connectors.

With Fly CLI 0.5.34 or later and an authorized Fly session, run the following from the project root. The deployment script expects a private, admin-only Sprite labeled `app:clausified`, with FFmpeg, Tesseract, English language data and uv installed. It sends only the compiled frontend, fictional sample, Python backend and dependency lock file. A new release is installed before switching the supervised HTTP service. The API runs on port 8080.

```sh
npm run deploy:sprite
flyctl sprites proxy --org your-organization --sprite clausified 8138:8080
```

Use `.tools/flyctl` in place of `flyctl` if the project-local binary is installed. Visit [the private tunnel](http://127.0.0.1:8138) while the proxy is running. A normal local server on port 8137 does not have access to the Sprite's gateway.

### Grant connectors

Use the [Fly dashboard](https://fly.io/dashboard/your-organization/sprites/connectors) to authorize a dedicated Box account and Deepgram project. Turn off access for all Sprites and restrict each grant to the `app:clausified` label. Confirm the access policy after Box OAuth. Box requires account-wide read and write permission. The folder chooser controls the destination of a save. It cannot limit the scope of an OAuth grant.

The server runs `sprite-env connectors find` to discover authorized gateways. No provider secrets are stored in the browser, repository or Sprite. Reload the studio and open Help to check the two configuration flags. When several accounts are available, pin the intended connection by setting `SPRITE_BOX_GATEWAY` or `SPRITE_DEEPGRAM_GATEWAY` to the corresponding Fly-issued gateway base URL on the service.

- Choose **New video → Import from Box**, open a folder and select an MP4, MOV or WebM. Only the selected file is downloaded. The browser keeps a copy for preview and sends it back to the Sprite for processing.
- Deepgram is opt-in. In **New video**, select the demo file and the private phrase “Snowfall”, check the Deepgram option and scan. Only extracted mono audio is sent for transcription. Matching happens on the Sprite. An empty transcript keeps the full audio track muted. Charges may apply. The one-click **Scan sample** outside this dialog remains OCR-only.
- After reviewing the rendered MP4, choose **Save to Box**, select a folder and confirm the save. The studio creates a new file. Name collisions do not overwrite existing content. Box allows 50 MiB including multipart data for uploads and 64 MiB for downloads.

## Code layout

- `src/main.tsx` mounts the app. `src/Studio.tsx` coordinates the editor.
- `src/components/` holds the player, timeline, finding rows, dialogs and reusable controls.
- `src/hooks/` manages review, playback, connector availability and cancellable media tasks.
- `src/utils/` contains shared media and timeline helpers. `src/integrations/` contains the connector controls and Box client.
- `server/connectors.py` handles grant discovery and Deepgram. `server/box.py` implements the Box routes. Tests use mocked provider responses and real FFmpeg and Tesseract.

## Rehearse the tracking demo

With the studio running, use `npm run demo:verify`. For an existing private Sprite tunnel on port 8138, run `npm run demo:verify -- --port 8138 --output .tools/rehearsal`. Choose a new output directory for each run or omit the output option to print the report only.

The command sends only the bundled fictional clip to the loopback port. It scans, tracks from one rectangle, exports and checks the MP4 digest. It decodes the result separately and checks the PIN, the comparison card and nearby content on all 144 frames against the fixture's known movement. A failed check stops the rehearsal before saving any output. It uses no Box files or speech credits.

## Development

- `npm run format` formats the web project with Prettier and Python with Ruff using two spaces. Prettier also sorts Tailwind classes.
- `npm run lint` runs ESLint and Ruff. `npm run check` checks formatting, lint, TypeScript, the production build and the media and editor tests.
- `npm test` runs the local integration suite including OCR, rendered mask pixels and audio samples. No credentials are required.
- `scripts/demo.py` generates the fictional sample using macOS fonts and local speech synthesis. The generated clip is included for other platforms.
