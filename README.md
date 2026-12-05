# Pelican on a bike

Day 5 of [Advent of AI Slop](https://advent-of-slop.quesma.com): a pelican on a bike.

A pelican sits on the bike and rides along a winding road, seen from behind, with the camera following it.

## How to play

- **Pedal:** press **A** and **D** in turn, left then right. Each correct stroke pushes the bike forward. Pressing the
  same pedal twice in a row does nothing. Four strokes a second reaches the top speed of 80 km/h.
- **Balance:** the left and right arrows tip the bike. A standing or slow bike keeps tipping on its own, so you have
  to push back. At about 32 km/h and above the lean holds where you leave it, and leaning there steers the bike across the road. Let go and it stays at that lean; push the other arrow to bring it back.
- **Road:** the road swings from side to side. With no steering, the bike drifts off its line on the bends, so lean into them.
- **Edge:** a warning shows near the edge of the road. Too close, and the bike falls over.
- **Snow:** the further you ride, the whiter the ground gets and the more snow falls. Gravity pulls harder and gusts push
  the lean about, so the balance gets harder.
- **Checkpoints:** a gate crosses the road every 200 m. Ride through it and a banner flies in to say so; the gate slides out at the bottom of the screen.
- **Falling:** past 40 degrees the bike falls over. Press **Enter** to start again.
- **Brake:** Space or S, or hold the Brake button.

Works with keyboard, mouse and touch: tap the two pedal buttons in turn, and hold Brake. Balance is only with the
arrow keys for now.

## Sources

None. The road, hills, posts, bike and pelican are drawn with SVG and CSS. No pictures, sounds or data come from
elsewhere.

## How it was made

Built with Claude Code, using Claude Haiku 5.5 (`claude-haiku-5-5`). Tokens used: not measured.

## Commands

```sh
pnpm install
pnpm dev      # http://localhost:5173/
pnpm build
```
