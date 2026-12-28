# Paper Carriage

Interactive stories about AI regulation and AI safety, built from primary documents. Each day is a train carriage, and each object in it opens a story.

## Run it

```bash
bun install
bun run dev
```

`bun run check` type-checks, tests and builds.

## Layout

| Folder | What it holds |
|---|---|
| `trails/`, `days/` | All content, as JSON |
| `queue/` | Reviewed stories waiting for a release date |
| `sources.yaml` | Where stories are looked for |
| `storylines.json` | Ongoing topics and the words that mark them |
| `parallels.json` | Other fields that already faced an AI question, used for deep dives |
| `runs/` | What each daily run found and chose |
| `memory/` | Headlines and links of relevant items, kept to spot long-running questions |
| `ideas/` | Unchecked parallels suggested by a model |
| `writer/` | Instructions for the scheduled writer |
| `pipeline/` | The daily pipeline: collecting, choosing and fact checking |
| `schema/` | The content model and its rules, shared by the site and the daily pipeline |
| `site/components/cards/` | One component per card type |
| `site/client/` | Browser code: navigation, answers, reading history |
| `site/lib/` | Build-time helpers |
| `site/art/` | Drawings |
| `tests/` | Tests for the schema, content and logic |

## The daily run

Every evening a workflow reads the sources, groups items about the same event, scores them in code and saves its choice for the next morning's edition in `runs/`. Nothing is written or published from it yet. If a run fails, it opens an issue and closes it after the next good one.

| Command | What it does |
|---|---|
| `bun run daily` | One run. Does nothing if the edition is already done |
| `bun run release` | Publishes the next story in the queue if one is due |
| `bun run backtest` | Replays the last two weeks without saving anything |
| `bun run sources:check` | Tests every source |
| `bun run ideas` | Asks for new parallels. Needs a llama.cpp server at `MODEL_URL` |

On a quiet day the run picks a deep dive instead: the parallel in `parallels.json` that the most publishers have touched on in the last two weeks.

Every week a second workflow asks a small open model, running on GitHub's own machine, for new parallels:

1. It reads the specialist headlines in `memory/` and names questions that several of them share.
2. It restates each question without mentioning AI, then names institutions in other fields that dealt with it.
3. Code rejects any institution without a matching Wikipedia article and an official link, and compares specialist with press attention.
4. The model argues against each parallel using the article. It is dropped unless the fit is strong and the supporting quote is really in the text.

Suggestions land in `ideas/`, with the best three ranked and every objection kept. None is used until someone checks it and adds it to `parallels.json`.

Scoring weights are in `pipeline/story/score.ts` and relevance words in `pipeline/story/relevance.ts`.

A source in `sources.yaml` has a `kind` (official, research, company, press, advocacy or analysis) and optionally a `role`:

- `supporting`: can back up a story but not lead one, such as unreviewed preprints.
- `aggregator`: lists other publishers' articles, so each item is credited to the site it links to. Its feed gives the date an article was listed, so no publication date is recorded.

## Daily drafts

A scheduled task follows `writer/WRITER.md` each morning: it reads the sources behind the latest run, writes a story, checks it and has it read by someone who sees only the text. Drafts are saved in a separate private repository. Nothing in it is published from here.

To read them in the site's design, clone that repository once into `drafts/` and run `bun run drafts`.

| Command | What it does |
|---|---|
| `bun run read <url>` | Saves the text of a page in a temporary folder |
| `bun run draft:check <file>` | Reads every source again and compares the story with it. `--text` prints only the words |
| `bun run drafts` | Fetches the newest drafts and opens them locally |

## Add a story

1. Add `trails/YYYY-MM-DD-slug.json`.
2. List its id in `days/YYYY-MM-DD.json`.
3. Run `bun run check`. It reports unknown sources, claims and links.

## Queue a story

A story that isn't tied to one day waits in `queue/NN-slug.json`, and the lowest number goes first. Each morning a workflow publishes the next one if three days have passed since the last story. An empty queue changes nothing.

```json
{ "mainPoint": "…", "claimIds": [], "useBy": null, "trail": { "…": "a story without id or date" } }
```

`reviewedBy` must name the person who checked it. Set `useBy` when the facts could go out of date: the story is skipped after that day.

Text may use `**bold**`, `~~struck~~`, `[label](aside:id)` and `[label](source:id)`. HTML is always shown as plain text.

To correct a published story, edit its JSON and add an entry to `corrections`.
