# SIMULATION desk

Paper runs only. No wallet, no chain, no real person, no real SSN. SSNs are the never-issued 9xx area or `SYN-` tokens.

This directory is Forge II's. It reads `leaf/` and `content/leaf_rules.json` and does not write there.

```bash
node sims/leaf/stress.mjs
node sims/leaf/reconcile25.mjs
python3 sims/citizens/testbed.py
python3 sims/assemble.py
node --test sims/test/*.test.mjs
```

`LEAF_STRESS_YEARS` defaults to 2000. The citizen scale list is in `sims/citizens/config.json`. The official draw is 10,000,000 synthetic resident adults, projected to 245.3 million adult citizens. 236 million is the package sensitivity.

Round 3 is `sims/round3/`. `node sims/round3/leaf.mjs`, then `python3 sims/round3/identity.py`, then `python3 sims/round3/report.py`. The layer log is `sims/round3/LAYERS.md`.

Age bands come from `sims/citizens/data/acs_2024_b01001.csv` (ACS 2024 1-year B01001). ACH return rates are labeled WATCH (dated 2013 baseline). Large shards and the full ground-truth file stay under `sims/testbed/` and are gitignored.
