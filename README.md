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
| `schema/` | The content model and its rules, shared by the site and the daily pipeline |
| `site/components/cards/` | One component per card type |
| `site/client/` | Browser code: navigation, answers, reading history |
| `site/lib/` | Build-time helpers |
| `site/art/` | Drawings |
| `tests/` | Tests for the schema, content and logic |

## Add a story

1. Add `trails/YYYY-MM-DD-slug.json`.
2. List its id in `days/YYYY-MM-DD.json`.
3. Run `bun run check`. It reports unknown sources, claims and links.

Text may use `**bold**`, `~~struck~~`, `[label](aside:id)` and `[label](source:id)`. HTML is always shown as plain text.

To correct a published story, edit its JSON and add an entry to `corrections`.
