# Subscriptions Tweaks

A personal Chrome extension that changes the YouTube subscriptions page.

## Install

1. Open `chrome://extensions` and turn on **Developer mode** (top right).
2. Click **Load unpacked** and pick the `extension/` folder.
3. Open https://www.youtube.com/feed/subscriptions.

After editing any file, click the reload icon on the extension's card in `chrome://extensions`, then refresh YouTube.

## Features

### Elliott Hulse pick

The first card in the subscriptions feed is a random video from the main
"Elliott Hulse | STRENGTH" channel, uploaded 2010–2016. Only likely "Yo Elliott"
viewer Q&A videos and mindset / life-advice talks are included (713 of the 1,242),
picked by hand from titles in `tools/selection.txt`. To change the rotation, edit
that file (commented-out lines are excluded) and rerun `tools/build_video_list.py`.

- The same video stays until you watch it. It counts as watched once playback
  reaches half its length, or 10 minutes in for longer videos. Ads don't count.
  This works no matter how you got to the video.
- The card's ⋮ menu has **Skip, show me another** and **Mark as watched**.
- Deleted or private videos are detected from their placeholder thumbnail and
  skipped automatically.
- Once every video is watched or skipped, the skipped ones come back.

### Sync across machines

The current pick and the watched, skipped and unavailable lists are kept in
`chrome.storage.sync`, so they follow you to any computer where you're signed in
to Chrome with sync on (including Extensions) and have loaded this extension.
Watching or skipping on one machine updates open YouTube tabs on the others
within a few seconds.

- The `key` in `manifest.json` pins the extension ID
  (`nonldncfncgpnnnogfgaalomcbfibpma`). Sync storage belongs to that ID, so keep
  the key as it is. Without it, each machine would get a different ID from the
  folder path and they wouldn't share anything.
- Each machine writes only its own record (`hp.<device>.*` keys; the device ID
  is in `chrome.storage.local`) and the state is the union of all records. Two
  machines can't overwrite each other, even if one was offline for a while.
- When neither machine has an open pick and both choose one at the same time,
  they settle on the newer one once sync catches up.

To start over everywhere: on a YouTube tab, open DevTools, switch the Console's
context dropdown from "top" to "Subscriptions Tweaks", and run
`chrome.storage.sync.clear()`. Then refresh.

The thresholds are `WATCHED_FRACTION` and `WATCHED_MAX_SECONDS` at the top of
`extension/features/hulse-pick.js`.

## Layout

```
extension/
  manifest.json
  data/videos.js            generated list: [id, title, seconds, views, approx date]
  features/hulse-pick.js    picks, renders the card, tracks watching
  features/hulse-pick.css
tools/build_video_list.py   regenerates data/videos.js from a yt-dlp listing
tools/selection.txt         which 2010–2016 videos are in the rotation
```

New features go in `extension/features/` and get added to `content_scripts` in
the manifest.

## Notes

- The card reuses YouTube's own CSS class names, so it picks up YouTube's
  styling (and dark mode) automatically. When YouTube redesigns, this is what
  is most likely to break.
- When the card is present, the feed grid is switched to CSS grid so the
  columns stay aligned. YouTube's own margins are worked out per card position
  and would be off by one after the extra card.
- Upload dates in `videos.js` are interpolated from a dozen real dates. They are
  accurate to within months, which is fine for "N years ago".
