// ChannelBreakout — a slow Donchian-channel breakout bot for cbBTC/USDC 1-minute bars.
//
// Idea: on 1-minute bars BTC mostly grinds and whipsaws. Fast trend signals (short EMA
// crosses) fire dozens of times a day and every round trip costs ~26 bps in fees,
// slippage and pool impact, so they bleed out. This bot only trades the big, slow
// moves: it watches the highest and lowest closes of the last 120 bars (2 hours) and
// acts only when the latest close breaks out of that channel.
//
//   - Entry: flat and the latest close prints above the highest close of the previous
//     120 bars -> buy with all cash. A fresh 2-hour high means the grind has turned
//     into a real up-leg, not a 1-minute wiggle.
//   - Exit: holding and the latest close prints below the lowest close of the previous
//     120 bars -> sell the whole position. A fresh 2-hour low means the up-leg has
//     broken down; sitting through the rest of the slide costs more than the round
//     trip already paid.
//   - Otherwise: do nothing. Cash earns nothing, but a flat bot that waits for a real
//     breakout beats a busy bot that pays the spread all day.
//
// Everything is computed from the bars the harness sends (bigint closes, exact
// comparisons) — no clock, no randomness, no network, no files. The same bars always
// produce the same orders, so the two graded executions agree byte for byte.

import { runBars, type BarsState, type Batch, type OrderInput } from './vendor/makefun-bars.ts';

/** Bars of history a close must break out of: 120 one-minute bars = 2 hours. */
const LOOKBACK_BARS = 120;
/** Reject a fill more than 1% past the close the order was decided on. */
const MAX_SLIPPAGE_BPS = 100;

/** Every close seen so far per symbol, oldest first, including the current bar. */
const closes = new Map<string, bigint[]>();

/**
 * The channel the current bar must break out of: the highest and lowest closes of
 * the LOOKBACK_BARS bars before the current one. Null until that much history exists.
 */
function channel(history: readonly bigint[]): { hi: bigint; lo: bigint } | null {
  if (history.length < LOOKBACK_BARS + 1) return null;
  const window = history.slice(history.length - LOOKBACK_BARS - 1, history.length - 1);
  let hi = window[0]!;
  let lo = window[0]!;
  for (const c of window) {
    if (c > hi) hi = c;
    if (c < lo) lo = c;
  }
  return { hi, lo };
}

function decide(state: BarsState, batch: Batch): OrderInput[] {
  for (const bar of batch.bars) {
    const seen = closes.get(bar.symbol) ?? [];
    seen.push(BigInt(bar.c));
    closes.set(bar.symbol, seen);
  }
  // Warm-up bars build history only; every order decided on one is rejected.
  if (state.warmingUp) return [];
  const orders: OrderInput[] = [];
  for (const { symbol } of state.hello.symbols) {
    const history = closes.get(symbol);
    const close = state.close(symbol);
    if (history === undefined || close === null) continue;
    const band = channel(history);
    if (band === null) continue;
    const held = state.positions.get(symbol);
    if (held !== undefined) {
      if (close < band.lo) {
        orders.push({ side: 'sell', symbol, qty: held.qty, max_slippage_bps: MAX_SLIPPAGE_BPS });
      }
    } else if (close > band.hi) {
      // All cash, but never past the weight cap (100% of equity here, so this is
      // the full cash; the min keeps the order valid if a cap ever tightens).
      const room = state.weightRoom(symbol);
      const cash = state.cash < room ? state.cash : room;
      if (cash >= BigInt(state.hello.fees.min_notional_quote_units)) {
        orders.push({ side: 'buy', symbol, notional_quote_units: cash, max_slippage_bps: MAX_SLIPPAGE_BPS });
      }
    }
  }
  return orders.slice(0, state.hello.caps.max_orders_per_bar);
}

await runBars({ onBatch: decide });
