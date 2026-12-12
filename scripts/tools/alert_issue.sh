#!/usr/bin/env bash
# Open a GitHub issue when a scheduled workflow fails, so a failure is never missed (the monthly refresh failed in
# November and December 2026 without anyone noticing). If an open issue with the same title exists, it adds a
# comment instead of a duplicate. Run by the workflows' last step with `if: failure()`.
#
#   scripts/tools/alert_issue.sh "<title>" "<what to check>"
#
# Needs GH_TOKEN (the workflow's token, with issues: write), GH_REPO and RUN_URL in the environment.
set -euo pipefail
title="$1"
advice="$2"
body="The run failed: ${RUN_URL}

${advice}

Opened automatically by scripts/tools/alert_issue.sh. Close this issue once a run succeeds."
open=$(gh issue list --state open --limit 100 --json number,title \
  --jq "map(select(.title == \"${title}\")) | .[0].number // empty")
if [ -n "$open" ]; then
  gh issue comment "$open" --body "Failed again: ${RUN_URL}"
else
  gh issue create --title "$title" --body "$body"
fi
