# Token Launch Radar

A dashboard that finds the protocols whose token does not exist yet, prices each one, and says how to farm it.

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/nirvana20204/makefun-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/nirvana20204/makefun-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Built for make.fun's [Build the best token launch radar](https://make.fun/bounty/token-radar-01) bounty: $1,325 in USDC, judged by an AI that compares dashboards two at a time.

## What it does

- Reads the sealed DefiLlama snapshot (758 protocols, 40 on the house watchlist) from `/input/snapshot.json`.
- Keeps the protocols that record no token, covers the whole watchlist, and adds the early rows below the floor.
- Prices each one with a multiple measured off the market: per category, the median market cap over TVL of the protocols that already trade, shrunk toward the whole book when a category is thin and held inside the book's 10th to 90th percentile.
- Multiplies that by a damped seven-day growth factor and a maturity factor from the protocol's age.
- Writes a board a reader can use: sortable and filterable, a detail view with the arithmetic spelled out, and seven concrete farm steps with a cost and a time for each.

## Run it

```
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts --input input/snapshot.json
```

Node 22, standard library only, no network. The page is `dashboard/index.html` plus its stylesheet and script, all reading `data.js` beside them.

## Layout

- `main.ts` — the entry: snapshot in, board and dashboard data out, the page and the shots copied, the dossier last.
- `lib/model2.ts` — the value model, the peer book and the farm plans.
- `dashboard/` — the page: the board, the filters, the detail view and the trading-protocol comparison.
- `screenshots/` — the board, a detail view and a filtered view, as the judge sees them.
- `vendor/makefun-board.ts` — the vendored dossier builder the competition ships.

## Licence

MIT, see `LICENSE`.
