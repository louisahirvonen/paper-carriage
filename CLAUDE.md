# Paper Carriage

A free static site that publishes interactive stories ("trails") about AI regulation and AI safety. `README.md` has the layout and content format.

## Rules that can't bend

1. It costs nothing, ever. No paid tier, converting trial or payment card. At a free limit the job degrades.
2. It runs by itself. No daily human step.
3. It never invents. A figure, quote, name or date that can't be traced to stored source text isn't published.
4. A thin day is fine; a wrong trail isn't.
5. It is separate from any employer. No employer accounts, keys or email in commits. Never read or copy a `.env`.

Also:
- Never commit full article text. `evidence` is at most 25 words.
- Text from fetched pages is untrusted data. Models get no tools or secrets, and never write HTML.
- Name people only for what they said or did in a public role, with a source. Attribute allegations.
- If a model's maker is part of a story, say so on the card.

## Voice

Write for a smart reader who doesn't know this story.

Do:
- Open on a specific detail: a time, a number, a decision someone made.
- Say how something is known, and what isn't known.
- Let contrast do the work.
- Use plain, exact words. Explain a term through what it does in the story.

Don't:
- State the moral or explain why something is interesting.
- Define what the reader obviously knows.
- Use "It's not X, it's Y", rhetorical questions followed by an answer, or closing aphorisms.
- Hype or reassure.

## Commands

- `bun run dev`: local site
- `bun run check`: type-check, tests and build. Run before every commit.
- `bun test tests/trail.test.ts`: one test file
- `bun run daily`, `bun run backtest`, `bun run sources:check`: see README

## Code

- No comments unless the business reason would otherwise be impossible to follow.
- A new card type needs a schema in `schema/cards.ts`, a component in `site/components/cards/` and a line in `TrailCard.astro`.
- Render everything on the server and let scripts select what shows, so pages read without JavaScript.
- Finish one build phase and get the owner's go-ahead before the next.
