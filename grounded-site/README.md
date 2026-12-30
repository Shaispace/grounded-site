# Grounded

The Grounded website: the always-on room, every set, what's on, passed on and people.

## Settings to add on Netlify (Site configuration > Environment variables)

| Name | Where it comes from |
| --- | --- |
| PATREON_CLIENT_ID | Patreon developer portal, "Grounded website" client |
| PATREON_CLIENT_SECRET | same place |
| PATREON_ACCESS_TOKEN | same place, "Creator's Access Token" |
| PATREON_REFRESH_TOKEN | same place, "Creator's Refresh Token" |
| YOUTUBE_CHANNEL_ID | the Grounded channel's ID (starts with UC) |
| TICKETTAILOR_API_KEY | Ticket Tailor > Box office settings > API |

Each is optional: without it, the site uses the files in `data/`.

## Updating by hand
- `data/sets.json`: every Grounded set (new ones also arrive from YouTube by themselves)
- `data/events.json`: used until Ticket Tailor is connected
- `data/passed-on.json`: passed on. The entry with places is how many circles the page shows; the ones not filled yet are empty. Then one entry a person: by, n (their session number), face, words (their own, never written for them), records (one to three, each with title, artist, words (their own) or line, cover, album (Bandcamp number), url, where), and ok (true only once they've said yes to their words and picture)

## People who played but aren't in Grounded

Past Ticket Tailor events join someone's thread when the event title names them.
For anyone missed, or who has no Grounded set, add them to `data/played.json`:

```json
{ "people": { "Name As It Should Appear": ["2484957", "words from the event title"] } }
```

## The room's order
The 24/7 room follows London's day. `data/dayparts.json` says which parts of the day each set suits
(waking, morning, afternoon, golden, late, night); a set can have several. New sets, and the members' mixes, are placed by
learning from those choices: each genre votes for the parts given to the sets that share it. To place one by hand, add it there
(a set by its YouTube id, a mix by its Patreon post number).
Each week is drawn afresh: no set plays twice within a day, or at the same time of day twice in a week.
Each new week also steers a set away from the hours it had the week before.
Sets run back to back, with no silence between them. The members' room works the same way, leaning towards members-only mixes.

## Tracklists
`/.netlify/functions/tracklists` reads every tracklist from the Patreon posts. Everyone sees the first five
tracks of a set; the rest open for members. To download every tracklist as a spreadsheet:
`/.netlify/functions/tracklists?export=csv&key=YOUR_UPLOADER_KEY`

## The notebook
Listeners' notes wait to be read at `#notes-admin` (it asks for the UPLOADER_KEY once per visit).

## The site's code
`index.html` loads ten small files in order: `base.js`, `player.js`, `room.js`, `mixes.js`, `nowplaying.js`, `pages.js`, `mixroom.js`, `search.js`,
`crates.js`, `app.js`. They share everything, so the order matters. A change usually means sending one of them, not all.

## Saved sessions and crates
What members save lives in Netlify Blobs ("members"), under their Patreon id, and nowhere else (`lib/saved.mjs`).
A crate's link is `/c/<link>`; stopping sharing retires that link for good. To delete someone's data, delete their
`m/` entry and any `crate/` entries that name it. Members' mixes in a shared crate play one minute from the middle for
people who aren't members. The page stops it, not Mixcloud, so treat it as a courtesy rather than a lock.
