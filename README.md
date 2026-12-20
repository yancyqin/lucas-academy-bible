# Bible Memory — Lucas Academy

**Remember the Word. Restore the Verse.**

App Store release **1.0.0 (5)** is owner-tested in TestFlight. Formal submission
is paused for a different computer. Continue from the [release handoff](docs/app-store/HANDOFF.md)
and run `npm run ios:preflight` before any Apple upload.

A calm, focused scripture-memory **test**. You get a short, length-scaled timer to
memorize a passage; when it ends the passage hides and you rebuild it in order by
tapping shuffled word/phrase tiles — with believable distractor words drawn from
*other* passages mixed into the bank. Levels ramp from a one-verse warm-up —
Level 0, “Jesus wept.” (John 11:35) — through Level 1 up to the twelve-verse
mastery challenge of Ephesians 4:1–12 (Level 20, rebuilt a verse at a time,
~3 min to memorize).

Each level draws from its own **bank** of curated scripture segments, so a replay of
a level can serve a different verse of similar difficulty. It plays as one run: every
game starts at Level 0 and continues until you finish or run out of hearts, then a
final screen shows your score (percentage of hearts kept) and PASS / FAIL.

The app and web share a calm home with Daily Verse, Pick a Verse and Challenge.
The web home **opens on Pick a Verse**: choose any book, chapter, and verse
(or a short range) in the edition you are reading, choose Easy / Normal / Hard /
Ultra / Practice, and the same sequence game is built from that passage on the spot. A link like
`https://bible.lucasacademy.org/?passage=JHN.3.16&translation=NIV&difficulty=hard`
plays that verse immediately — see [Pick a Verse](#pick-a-verse--play-any-passage).

The home screen also has a **Daily Verse** tab. Web daily word games live in its
Practice options, and Bible language/edition choices live in the top edition button. The first request for each
America/Los_Angeles calendar day asks YouVersion for that day's selection and
turns it into a length-matched memory challenge. Players can keep the
public-domain **WEB**, switch to **NIV**, **NIrV**, or **NASB 2020**, or play in
Chinese with local public-domain **CUV**, YouVersion **CCB** (当代译本), or
**CCBT** (當代譯本). Licensed text is requested only when it is needed and is
cached server-side by translation plus passage ID.

The interaction loop is inspired by the focus and progression of Human Benchmark’s
Sequence Memory test, but the look, feel, and content are entirely our own.

Production home: **https://bible.lucasacademy.org**.

---

## Quick start

```bash
npm install
npm run dev      # Vite dev server (default http://localhost:5173)
npm run dev:worker # build + local Worker, including the protected Bible API proxy
```

Other commands:

```bash
npm run build    # type-check (tsc -b) + production build to dist/
npm run package:itch # relative-path build + upload-ready itch ZIP
npm run preview  # serve the production build locally
npm test         # run the Vitest game-logic suite once
npm run test:watch
```

Deploy the production build as an assets-only Cloudflare Worker:

```bash
npm run build
npx wrangler deploy
```

The custom domain is declared in `wrangler.jsonc`; Cloudflare manages its DNS
record and TLS certificate automatically.

Package the self-contained itch.io HTML5 build with:

```bash
npm run package:itch
```

This creates `lucas-academy-bible-itch.zip`. Its `index.html` is at the ZIP root
and its asset URLs are relative, so itch.io can extract and run it in an iframe.
The itch build has no paid assets, external runtime dependencies, or backend;
its Daily Verse tab is omitted because itch cannot provide the protected
same-origin API. The build target `VITE_DIST_TARGET=itch` (the older
`VITE_ITCH_BUILD=true` still works) also removes licensed translation choices
and the translation copyright footer while keeping the complete WEB Challenge
game. Run the personal `$itch-zip` skill to rebuild and validate the
upload-ready archive.

The iOS App Store build is `npm run build:native` (`VITE_DIST_TARGET=ios`,
output `dist-native/`): fully offline — Daily Verse, Challenge and Pick a Verse in the
bundled WEB + CUV editions — wrapped with Capacitor.
Platform differences (file save, external links, storage) live in
`src/platform.ts`; the plan and release checklist are in
[docs/DISTRIBUTION.md](docs/DISTRIBUTION.md).

Requirements: Node 18+ (developed on Node 20). The main game runs in the browser
and progress is saved to `localStorage`. A small same-origin Cloudflare Worker
endpoint powers Daily Verse; there is no login, advertising, or user database.

### YouVersion configuration

The YouVersion App Key is server-only. Configure production with:

```bash
npx wrangler secret put YVP_APP_KEY
```

For local Worker testing, put `YVP_APP_KEY=...` in `.dev.vars`; that file is
gitignored. Never expose the key through Vite variables or commit it to the
repository.

Daily Verse uses YouVersion's `verse_of_the_days` endpoint. Runtime passage text
uses YouVersion Bible IDs WEB `206`, NIV `111`, NIrV `110`, NASB 2020 `2692`,
CCB `36`, and CCBT `1392`.
The API-returned title, abbreviation, copyright notice, and YouVersion link are
displayed in one app-wide footer below the rounded game card on every screen.
WEB and CUV display their public-domain status in that same footer.

Pick a Verse uses `/bibles/{id}/books`, compacted server-side to book id,
localized title, canon, and the highest verse number per chapter (a few KB
instead of ~2 MB), keeping the 66 canonical books. Verse numbers an edition
merges away still resolve through the passages endpoint, so offering 1…highest
is safe. The two public-domain editions never touch the API at all: **WEB
and CUV ship as per-book files** under `public/web/` and `public/cuv/`
(`python3 scripts/build_bible_assets.py`; `--index-only` rebuilds just the
`index.json` catalogues from the book files already on disk, `--edition cuv`
limits it to one edition). `src/local-bible.ts` reads them in the browser and
in the offline iOS app alike. Each index also lists the handful of verse
numbers an edition genuinely skips, so the picker never offers one.

`DAILY_VERSE_KV` caches the daily selection separately from scripture text. The
selection is shared across translations for that Pacific calendar date; passage
text and translation metadata are cached by Bible ID and passage ID. The app key
never reaches browser JavaScript.

---

## Pick a Verse — play any passage

The first home tab builds a game from a passage the player names, at a
difficulty they choose. Nothing here comes from the level banks: the passage is
fetched at play time and chunked, sectioned, and stocked with decoys on the spot.

**Choosing.** Book / Chapter / Verse / Through are plain `<select>`s, so iPads and
phones get their native wheel picker. The lists come from the *chosen edition's*
own catalogue (`GET /api/books?translation=…`), which is why the book names are
localized (Genesis / 创世记 / 창세기) and why the chapter and verse counts are
right for that edition rather than approximately right. Switching edition or
language keeps the selection where it can and pulls it inside that edition where
it cannot. A range spans at most **8** verses, in the picker and in a link
alike — Psalm 119 in one round would be 176 verses against a 45-second timer.

The picker offers the **66-book Protestant canon**. YouVersion's WEB carries 14
more books tagged `deuterocanon` (Sirach, 4 Maccabees, Psalm 151…) that no other
edition here has; the Worker drops them, so the book list never contains
something that vanishes the moment the player switches language.

**Difficulties** live in [`src/game/verse-modes.ts`](src/game/verse-modes.ts):

| Mode | Tiles | Hints | Decoys | Clock | Hearts |
| --- | --- | --- | --- | --- | --- |
| Easy | whole phrases (`tileGroup: 3`) | empty slots | 0 | 4.0 s/word (12–60 s) | 5 |
| Normal | words | empty slots | 0 | 3.0 s/word (10–45 s) | 3 |
| Hard | words | none | 6 | 1.5 s/word (18–120 s) | 3 |
| Ultra | every token is its own tile | none | 8 single-word decoys | 1.1 s/word (20–150 s) | 3 |
| Practice | words | empty slots | 0 | **no timer** | 5 |

The lever that decides how hard a round really feels is **how many tiles** there
are, and `tileGroup` (an optional `LevelPolicy` field the level banks leave
unset) is the main knob that moves that in English. Normal and Hard use
`autoChunk`, which keeps small function words attached to a content word; Ultra
uses the tokenizer directly, so `the`, `and`, and `of` are all independent tiles.
Ultra's decoys are also single tokenizer words. Recall always gets twice the
memorize time, and Practice removes both clocks and the overtime heart drain.
Decoys stay inside the edition being played: WEB and
CUV draw from the bundled collection (never from the picked chapter), and a
licensed edition fetches one extra well-known passage from a different book. If
that second request fails the round still plays, decoy-free — the verse itself
already loaded.

**Links.** The query string is the YouVersion passage id, unchanged:

```
?passage=JHN.3.16                      # single verse, saved edition, Normal
?passage=PSA.23.1-3&translation=CUV    # a range, in a named edition
?passage=JHN.3.16&version=111          # YouVersion's own Bible id (bible.com/bible/111/…)
?passage=JHN.3.16&difficulty=ultra     # easy | normal | hard | ultra | practice
```

`passage` and `translation` are exactly the parameters the Worker's own
`/api/passage` takes, so a link can be built straight from anything already
holding a YouVersion reference — and read back the same way. An unknown
difficulty or edition falls back rather than failing, an edition named in a link
is used for that visit without overwriting the player's saved choice, and a
passage that edition does not have opens the picker with the API's own message.
**Copy link** on the panel produces the link for the current selection.

---

## Guessing games — redundancy you can play

On the Pick a Verse tab, three cards under the verse choose how to play it:
**Rebuild** (the Sequence game, with its difficulty row), **Guess Letters** and
**Next Word**. The two guessing games have no difficulty; both count every try and colour what was guessed by how many tries
it took (first try / second / three or more), so the end screen shows where the
passage was predictable: the part a reader can fill in is what Claude Shannon called
redundancy.

**Guess Letters** is Shannon's own game. Every word appears with its start
showing and its ending hidden: the last letter of a short word (up to four letters),
the last two of a longer one; a Chinese word hides its last character (or last two,
from four characters up). Each hidden letter is picked from four. The other three are
letters that other words starting the same way have there (beside God's *d*: *o*,
*s*, *n* from good, gospel, gone), so spelling alone rarely settles it and the words
before have to. One-letter words and numbers are shown whole. Most endings come on the
first try; Shannon played this game to show that about half of English is redundant.
On a laptop, typing the letter or its number (1–4) picks it.

**Next Word** is next-word prediction, the game a language model trains
on. Each sentence starts with a few of its opening words handed over as context
(about a quarter of the sentence, one to three words); every word after them is
picked from four choices before it appears. Only what came before is ever on the page.

- The logic is [`src/game/guess.ts`](src/game/guess.ts) (pure, seeded, tested in
  `src/game/__tests__/guess.test.ts`); the screen is
  [`src/components/GuessPhase.tsx`](src/components/GuessPhase.tsx).
- Tokens come from the Sequence tokenizer, so the words and their punctuation
  rejoin into the passage exactly. Choices show bare words: a trailing comma
  never gives the answer away.
- Word decoys are real words from other passages in the same edition and from the
  rest of the passage, chosen to look like the answer: a function word (the, of / 的,
  在) gets function-word decoys, a capitalised English word gets capitalised decoys,
  and a Chinese word gets decoys with the same number of characters. Character decoys
  come first from words that start the same way (世 → 界, 代, 上) and always take the
  answer's case. So context decides the guess, not the shape of the word.
- The screen's own words switch to Chinese for a Chinese passage.
- A link opens either game directly: `?passage=JHN.3.16&translation=CUV&game=letters`
  or `&game=words`; **Copy link** writes the chosen game into the link. **Play again**
  reshuffles the choices without fetching the passage again.

## Scripture data — `data/verses.json`

The public-domain WEB Challenge baseline comes from `data/verses.json`. Rebuild it
and its level banks with:

```bash
python3 scripts/build_scripture_json.py
python3 scripts/build_level_banks.py
```

The first step rebuilds the approved passage list from WEB plus local Chinese
CUV; the second regenerates the difficulty-matched question banks. Rebuild the local
per-book CUV assets used for arbitrary Daily Verse references with:

```bash
python3 scripts/build_bible_assets.py   # WEB + CUV per-book files under public/
```

NIV, NIrV, NASB 2020, CCB, and CCBT are never written into the repository. The
Worker requests the selected licensed translation for the chosen question at
play time and obtains distractors from a different passage in that same
translation. Chinese text is segmented into word-like terms with
`Intl.Segmenter`, with particles and punctuation attached to neighboring terms.

- **The WEB baseline is public domain.** It is the default, works offline, and is
  the reproducible source for references and progression.
- **CUV is a playable local translation**, not a secondary hint. The approved
  passage collection carries `bookZh` + `textZh`, and the per-book assets under
  `public/cuv/` let Daily Verse resolve any CUV reference without a licensed-text
  request.
- The text is treated as **read-only**. The app never rewrites, modernizes,
  paraphrases, corrects, or silently normalizes scripture — punctuation and
  capitalization are preserved exactly (including curly quotes `“ ” ‘ ’` and the
  em dash `—`).
- Duplicated / overlapping passages in the source are **intentional** and left as-is.
- The app reads the top-level `passages` array. Each passage has:
  - `id` — stable identifier, e.g. `passage-001`
  - `reference` — e.g. `John 11:35`
  - `verses` — array of `{ verse, text }`
  - `text` — the full passage; for multi-verse passages this equals the verse
    texts joined by a single space.

Neither `data/verses.json` nor `scripts/build_scripture_json.py` is modified by this app.

---

## The levels — per-level question banks

Each level is a JSON file in [`src/game/levels/`](src/game/levels) —
`level-00.json` … `level-20.json` — holding the level’s **policy** plus a **bank** of
questions. **Level 0** is a single fixed warm-up verse (“Jesus wept.”); levels 1–20
each draw from a bank of similar-difficulty segments. Levels 1–12 contain 15
questions each through Level 16. Level 17 contains 11, Level 18 contains 13,
and Levels 19–20 remain at 9 because no additional unused source passages fit
their length bands. There are 283 questions total. The files are the source of
truth and are meant to be read and hand-edited
(a test validates every question against `verses.json`, so a bad edit fails loudly).
Open any file to check the verses chosen for that level.

Regenerate the banks from `verses.json` with:

```bash
python3 scripts/build_level_banks.py   # OVERWRITES src/game/levels/level-*.json
```

The generator slices every passage into candidate segments — clause fragments,
single verses, 2–6-verse runs, and whole passages — and assigns each to the level
whose word-count window fits. That’s how long passages fill the hard levels while
their shorter fragments (e.g. a single clause of a verse, labelled `John 3:16a`) feed
the easy ones. Level 0 is pinned to “Jesus wept.” (and it’s excluded from Level 1).

Each level file’s `policy` declares:

| field | meaning |
| --- | --- |
| `hearts` | always **3**; a right-word/wrong-order tap costs ½, an out-of-verse word costs 1 |
| `hintLevel` | `slots` (numbered answer slots) · `count` (“x of y placed”) · `none` |
| `granularity` | legacy field (retained for data shape; chunking is now content-word based) |
| `sectionBy` | rebuild in one go (`none`), per sentence, or per `verse` |
| `distractorsPerSection` | decoy tiles added to each section’s bank |
| `memorizeSecondsPerWord` / `memorizeMin` / `memorizeMax` | timer scaling |

The difficulty curve (every level has **3 hearts** — difficulty comes from tile
size, distractors, hints, sectioning, timer, and length): the early band ramps
gently in small word-count steps with big phrase tiles and few decoys (levels
1–~10); the middle switches to shorter phrases then single words with count → no
hints; the late levels use single-word tiles, sentence/verse sections, and the
most distractors, ending on the longest-passage mastery challenge. A wrong tap
that is a **word from the verse** (just out of order) costs only **half a heart**;
a tap on a **word that isn't in the verse** costs a whole one.

**Adaptive by design.** `levels.ts` auto-loads every `level-*.json` (via
`import.meta.glob`) and sorts by the `level` field — there's no import list to
maintain. To add, remove, or re-tune levels you mostly edit the generator's table
(or the JSON) and rerun; the app adapts (MIN/MAX/TOTAL all derive from the files).

**Chunking guarantees** (upheld at build time and re-checked by tests):

- Tiles are only ever contiguous groups of the source tokens, so joining them back
  with single spaces reproduces the passage text exactly.
- **Content-word tiles:** each tile carries exactly one content word plus the little
  function words (虚词 — `the`, `of`, `to`, `him`, `is`, …) that lean on it, so a lone
  “the”/“this” is **never** its own confusing card. E.g. John 3:16 →
  `For God` · `so loved` · `the world,` · `that he gave` … The 虚词 list lives in
  `src/game/chunk.ts` (`FUNCTION_WORDS`) and is mirrored in `build_level_banks.py`,
  which only keeps questions with ≥2 content words. Distractors must carry a content
  word too.
- Punctuation stays attached to its word; there are never punctuation-only tiles.
- Repeated words become **separate tile instances with unique IDs** (e.g. Ephesians 4:5
  “one Lord, one faith, one baptism,”).

**Sectioning.** Long passages aren’t dumped on screen as hundreds of tiles. They’re
memorized whole, then rebuilt one section (verse or sentence) at a time with a
“Verse X of Y” / “Part X of Y” indicator; a mistake spends from the level’s heart
count, and finishing every section completes the level.

**The memorize timer.** Time is `words × memorizeSecondsPerWord`, clamped to the
level’s min/max — generous early (~3s/word), tight later (~1.3s/word). At zero the
passage hides and recall begins; you can also hit **Start recall** early.

**The challenge (recall) timer.** Rebuilding is itself timed: you get **2× the
memorize time**. If the clock runs out before you finish, you enter overtime and
**bleed ¼ heart every 1.5s** until you finish or run out of hearts (which ends the
run). Hearts use a smooth game-style silhouette with discrete ¼ / ½ / ¾ / full
fills, and the lost hearts lower your final score.

**Distractors** ([`src/game/distractors.ts`](src/game/distractors.ts)) are real
contiguous word-windows taken **only from other passages** — never invented. They’re
chosen to match the length of the correct tiles and are filtered so a distractor is
never identical to a correct chunk in the same section (keeping every round solvable
and unambiguous). Tiles are shuffled with a seedable Fisher–Yates shuffle, and the
builder avoids handing you a round that’s already in order.

---

## Audio & narration

The game keeps its audio offline-safe: a few original local WAV clips cover the
most latency-sensitive interaction cues, with 19 owner-selected local victory
MP3 clips (see [`src/audio/`](src/audio)).

- **Interaction sounds — Web Audio API** ([`sound.ts`](src/audio/sound.ts)): a soft
  start cue, a gentle click, ascending pentatonic notes for consecutive correct
  picks, a soft low note for a wrong pick (never a harsh buzzer), and 19 recorded
  victory clips shuffled without repeats until the pool is exhausted. Each is
  3–5 seconds, with vocals at 50% and a baked-in 0.9-second accompaniment fade.
  The finale continues the current clip without overlapping another fanfare.
  Three synthesized motifs remain only as a media-playback failure fallback.
  - The `AudioContext` is created only after a user gesture (autoplay-safe).
  - Missing / blocked audio degrades to silent no-ops.
- **Scripture narration — Fangfang MP3 + SpeechSynthesis API** ([`speech.ts`](src/audio/speech.ts)):
  175 curated CUV verses use owner-reviewed Fangfang recordings, served by the
  website's Cloudflare Static Assets. Clips load only after Listen, with full
  verse matching and browser speech fallback for missing or failed recordings.
  Shared catalog: `/audio/cuv-fangfang/catalog.json`; CORS permits other domains
  to reuse its absolute audio URLs. See [recording status and incremental
  workflow](docs/NARRATION.md). Private voice references and WAV masters stay
  outside Git; online narration is excluded from offline distribution builds.
  For other passages,
  the passage is read aloud with a preferred natural English voice, **slowly** — it is
  spoken clause-by-clause with a pause between clauses at a reduced rate. (Gap-pacing is
  what actually slows it down; browsers, notably iOS Safari, clamp a very low `rate`.)
  - Passage narration starts from **▶ Listen** — on the memorize screen and again
    on the level-complete screen, where you can hear the verse you just rebuilt.
    Victory recordings already contain speech; no browser praise is layered over them.
    **⏹ Stop** ends narration, and leaving the screen stops narration too.
  - If both recording playback and `speechSynthesis` are unavailable the Listen
    button hides and the game plays normally without it.
- The sound preference is persisted, and **sound is never the only channel** —
  correct/wrong, hearts, section changes, and completion are all conveyed visually
  and announced to screen readers as well.

### Browser limitations to know

- **Voice quality & availability vary by browser/OS.** Voices load asynchronously
  (`voiceschanged`); on some platforms the first utterance may use a default voice
  until the list populates. Some browsers expose no English voice at all — narration
  simply becomes unavailable and the game is fully playable without it.
- Chrome/Safari may **suspend audio** until the first tap; the engine resumes the
  context on the first interaction.
- Speech may not start until a user gesture, and some in-app / headless browser
  frames don’t implement `speechSynthesis`.

---

## Accessibility & responsiveness

- Semantic `<button>` tiles; full keyboard operation with a visible focus ring.
- Screen-reader labels on tiles; polite/assertive live regions announce correct and
  wrong picks, hearts remaining, verse changes, and level completion.
- Colour is never the sole signal (icons + text + announcements accompany it), aiming
  for WCAG AA contrast on the parchment/navy palette.
- `prefers-reduced-motion` is respected (animations collapse to near-instant).
- Works desktop → tablet → phone: ≥44×44px targets, tiles wrap, the answer area stays
  visible while choosing, independent scroll for long banks, safe-area insets, and no
  horizontal page scroll. Feedback text uses reserved height to avoid layout shift.

---

## Progress & persistence

**It's one arcade-style run.** Every Challenge starts at **Level 0** and goes verse by
verse; there's no level map, resume, or per-level jump. "Begin challenge" and
"Play again" start a fresh run at Level 0. Clearing a level advances to the next;
**running out of hearts ends the run**. Sound and the
selected translation are persisted in `localStorage`
(`src/game/progress.ts`, validated so corrupt data can never crash the app).

**Certificate.** The run ends on a certificate (by Lucas Academy, dated) for the
**highest level you fully passed**. The **failed level is excluded** from both the
certificate level and the score — fail at Level 7 and the certificate is for Level 6,
scored over Levels 0–6 only. The score is the **percentage of hearts kept** across the
cleared levels (`heartPercent` in `scoring.ts`; a flawless run is 100%). A full run
adds a "Full challenge complete" mark; failing the very first level shows a "try again"
screen instead of a certificate. The certificate shows the date + time and a cursive
"Lucas Academy" signature, and can be **downloaded as a PNG** — drawn on a canvas with
no external libraries (`src/game/certificate.ts`). Between levels, a quick screen shows 1–3 stars for that
level (3 = flawless). The whole UI runs full-screen and scales up on large displays.

---

## Project layout

```
data/verses.json            # public-domain WEB + CUV baseline
scripts/build_scripture_json.py
scripts/build_level_banks.py  # regenerates the per-level question banks
worker/index.js             # protected YouVersion proxy + KV caching
src/
  translation-config.ts    # supported player-facing translation choices + Bible IDs
  youversion.ts            # runtime passage loading + translated Challenge builder
  daily.ts                 # Daily Verse loading + length-matched challenge
  books.ts                 # Pick a Verse book/chapter/verse catalogue + clamping
  verse-request.ts         # YouVersion passage ids + ?passage= deep links
  data/scripture.ts         # typed loader for verses.json
  game/
    levels/level-01..20.json # per-level policy + question bank (editable, validated)
    levels.ts               # loads the 20 bank files + timer scaling
    chunk.ts                # scripture → tiles + sentence split (round-trip guaranteed)
    distractors.ts          # decoys drawn from other passages
    random.ts               # seedable RNG + Fisher–Yates shuffle
    build.ts                # draw a bank question → sections + shuffled tile banks
    verse-modes.ts          # Pick a Verse difficulties → policy + level builder
                            #   (tileGroup = the Easy/Normal tile-size lever)
    recall.ts               # pure recall state machine (hearts, undo, sections)
    scoring.ts              # star rating
    progress.ts             # localStorage load/save/validate
    __tests__/              # Vitest logic tests
  audio/sound.ts            # Web Audio interaction sounds
  audio/speech.ts           # SpeechSynthesis narration (slow, gap-paced)
  components/               # Welcome, StudyPhase (memorize timer), Recall, Complete, …
  App.tsx                   # game-flow state machine
```

---

## Tests

`npm test` runs the Vitest suite covering the important game logic, including: every
bank question references a real passage and exactly matches the configured source; Level 1
leads with John 11:35 and reconstructs exactly “Jesus wept.”; every question in every
level chunks back to its source; distractors come only from other passages; duplicate
words get unique IDs; the shuffle doesn’t mutate its input; the memorize timer scales
with length within bounds; every question in every level is completable; progress
unlocks only after completion and survives a reload; invalid localStorage is handled
safely; wrong picks reduce hearts; long passages advance through their sections; and
neither the memorize nor the level-complete screen ever reads the full passage on
its own — passage speech starts only from a Listen tap; short victory praise is
the one intentional automatic voice cue.

For Pick a Verse it also covers: passage ids round-trip through the deep-link
reader and writer; an unusable `?passage=` is ignored; every difficulty rebuilds
the passage exactly and produces the decoy count it promises; only Practice
removes the clocks; Easy really does hand over far fewer tiles than Normal or
Hard; the deuterocanon never reaches the picker and a book missing a chapter is
dropped; every USFM id shape round-trips through the link reader; a hand-edited
range is capped; the catalogue never offers a verse an edition merged away;
selections clamp into whatever edition is chosen; and a `?passage=` link plays
that verse using the YouVersion id verbatim; Ultra exposes every tokenizer word
and adds eight single-word decoys.
