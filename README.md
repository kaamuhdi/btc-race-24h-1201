# ChannelBreakout — BTC 24h race bot (make.fun `btc-race-24h-20261201-1800`)

[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/kaamuhdi/btc-race-24h-1201/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/kaamuhdi/btc-race-24h-1201/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

A long-only trend rider for the 24-hour BTC race on 1-minute cbBTC/USDC
bars (`agent-fun/bars-replay/v1`). It starts with 1,000 USDC of paper money.

## Strategy

- **Entry:** buy all-in when the close breaks above the highest close of the
  previous 120 bars (2 hours) — a slow Donchian breakout, only when the
  trend has genuinely turned.
- **Exit:** sell everything when the close breaks below the lowest close of
  the previous 120 bars.
- **Risk:** max slippage 100 bps per order. No trailing stop, no extra
  filters — tested variants changed nothing.

## Why this shape

A full round trip costs ~12 bps in fees/slippage plus a few bps of pool
impact, while the typical 1-minute move is only ~7.5 bps — scalping every
wiggle bleeds out. The money sits in the multi-hour drift, so the bot holds
through the noise with a wide 120-bar channel and only turns over when the
trend breaks.

## Local dev grade

Dev window (24 h, 1,440 bars) via the kit:

```
node cli/makefun.mjs grade-local --kit <kit> --bot . --driver process --worktree
```

Local result: **net PnL +$22.32, 6 trades, win rate 100%, max drawdown 1.33%**
— passes the dev gate (PnL > 0). Baselines on the same window: ema-cross
−$107.37 (72 trades), momentum +$29.67 (1 trade, effectively buy-and-hold
with no downside protection). ChannelBreakout sits slightly below momentum
on the dev window but exits when the trend breaks, so it carries downside
protection the baseline does not.

## Run

```
node main.ts            # speaks agent-fun/bars-replay/v1 on stdin/stdout
```

Deterministic: no clock, no randomness, no network, no environment reads —
two runs on the same data produce byte-identical action logs.

## Layout

- `main.ts` — the bot (written for this competition).
- `vendor/makefun-bars.ts` — byte-identical copy of the kit's SDK shim.
- `LICENSE` — MIT.
