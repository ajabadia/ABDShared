#!/usr/bin/env bash
# Shared baseline pruning helper: keeps only the newest N baseline snapshots in a directory.
set -euo pipefail

BASELINE_DIR="${1:-Tests/baselines}"
KEEP_COUNT="${2:-5}"

if [ ! -d "$BASELINE_DIR" ]; then
  echo "prune_baselines: directory '$BASELINE_DIR' not found; nothing to prune."
  exit 0
fi

mapfile -t FILES < <(ls -1t "$BASELINE_DIR" 2>/dev/null || true)
TOTAL="${#FILES[@]}"
if [ "$TOTAL" -le "$KEEP_COUNT" ]; then
  echo "prune_baselines: $TOTAL entries <= keep=$KEEP_COUNT; nothing removed."
  exit 0
fi

REMOVED=0
for ((i=KEEP_COUNT; i<TOTAL; i++)); do
  rm -rf -- "$BASELINE_DIR/${FILES[$i]}"
  REMOVED=$((REMOVED + 1))
done
echo "prune_baselines: removed $REMOVED old entries from '$BASELINE_DIR' (kept $KEEP_COUNT)."
