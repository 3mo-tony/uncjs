#!/usr/bin/env bash
set -euo pipefail

# Usage:
#   ./commit-and-push.sh "commit title"
#   ./commit-and-push.sh "commit title" -d "optional longer description"
#
# Formats, lints, commits, and pushes. If the current branch is not on the
# remote yet, publishes it with --set-upstream.

if [ -z "${1:-}" ]; then
  echo "Error: Commit message is required as the first argument."
  echo "Usage: ./commit-and-push.sh \"commit title\" [-d \"description\"]"
  exit 1
fi

MESSAGE="$1"
DESCRIPTION=""
if [ "${2:-}" = "-d" ]; then
  DESCRIPTION="${3:-}"
fi

echo "Running \"npm run format\"..."
npm run format || echo "npm run format finished with errors or is not configured — continuing..."

echo "Running \"npm run lint:fix\"..."
npm run lint:fix || echo "npm run lint:fix finished with errors or is not configured — continuing..."

echo "Running \"git add .\"..."
if ! git add .; then
  echo "Error: \"git add .\" failed."
  exit 1
fi

echo "Running git commit..."
if [ -z "$DESCRIPTION" ]; then
  git commit -m "$MESSAGE"
else
  git commit -m "$MESSAGE" -m "$DESCRIPTION"
fi

BRANCH="$(git branch --show-current)"
if git rev-parse --abbrev-ref --symbolic-full-name '@{u}' >/dev/null 2>&1; then
  echo "Running \"git push\"..."
  git push
else
  echo "Branch has no upstream — publishing \"$BRANCH\" to origin..."
  git push -u origin HEAD
fi

echo "All commands executed successfully."
