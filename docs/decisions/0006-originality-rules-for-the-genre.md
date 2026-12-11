# 0006. Originality rules for the genre

Status: accepted and built. The rules are written down here and in `AGENTS.md`, and `resources/js/game/data.test.ts`
(`banned terms`) checks the game's data and copy for gendered pronouns, partner words, franchise terms and the genre's
catchphrases. `content/jokes.json` is not covered by it.

## Context

The game resembles the classic handheld monster-battle genre on purpose, because that is the joke's shape. Research in
`docs/research/` looked at what that genre's owners have enforced and what other games ship without trouble. This is
research, not legal advice.

## Decision

- Use freely: turn-based fights, health bars, a type chart, four moves, and original pixel sprites.
- Avoid any name, creature, item, slogan, font, sound or screen layout from an existing game, film or show. Avoid any
  capture or throwing mechanic. Avoid creature-name puns in the title, domain or share images.
- Avoid the look of any real messaging app, real brands (except that `/slop` names the tools really used) and real people.
- Monsters are red-flag archetypes of any gender, drawn by code. Their names, moves and copy are written for this game.
- Exes are "they" or "your ex". Jokes aim at behaviours, never at who someone is.

## Consequences

- There is no way to collect a monster. The loop is a fight, then a fight against yourself.
- A unit test over the game's data and copy rejects gendered pronouns and the franchise terms of the genre. It is a net, not a review.
- A person still reads the copy: a word list cannot judge a joke.
- Someone with a legal question about this project should ask a lawyer. These rules lower the risk and do not remove it.
