# Pelican on a bike

Day 5 of [Advent of AI Slop](https://advent-of-slop.quesma.com): a pelican on a bike.

This is the first step: the bike on a road, with no pelican yet. Pedal to ride, brake to stop. The pelican and
the rest of the controls come in later steps.

## How to play

- **Pedal** (right arrow or D, or hold the Pedal button): speed up, up to 80 km/h.
- **Brake** (left arrow or A, or hold the Brake button): slow down and stop.
- Let go of both to coast; the bike slows down slowly.

Works with keyboard, mouse and touch.

## Sources

None. The road, hills, bike and sky are drawn with SVG and CSS. No pictures, sounds or data come from elsewhere.

## How it was made

Built with Claude Code, using Claude Haiku 5.5 (`claude-haiku-5-5`). Tokens used: not measured.

## Commands

```sh
pnpm install
pnpm dev      # http://localhost:5173/
pnpm build
```
