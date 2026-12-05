# Pelican on a bike

Day 5 of [Advent of AI Slop](https://advent-of-slop.quesma.com): a pelican on a bike.

A pelican sits on the bike and rides along a road.

## How to play

- **Pedal:** press **A** and **D** in turn, left then right. Each correct stroke pushes the bike forward. Pressing the
  same pedal twice in a row does nothing. Four strokes a second reaches the top speed of 80 km/h.
- **Lean:** the left and right arrows tilt the pelican back and forward. It springs back when you let go.
- **Brake:** Space or S, or hold the Brake button.
- The bike slows down on its own when you stop pedalling.

Works with keyboard, mouse and touch: tap the two pedal buttons in turn, and hold Brake.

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
