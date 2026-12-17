#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
repo=TajibSmajlovic/moj-dzemat
app=${APP_SLUG:-}
mode=${1:---dry-run}
if [[ $mode == --apply ]]; then
  : "${APP_TOKEN:?}" "${APP_SLUG:?}" "${GH_TOKEN:?}"
elif [[ $mode != --dry-run ]]; then
  exit 2
fi

inspect() {
  local response
  response=$(gh api graphql -F number="$number" -f query="$(cat pull-request.graphql)")
  head=$(jq -er '.data.repository.pullRequest.headRefOid' <<< "$response")
  decision=$(jq -er --arg app "$app" -f decision.jq <<< "$response")
  echo "#$number $head $decision"
}

prs=$(gh api --paginate "repos/$repo/pulls?state=open&base=master&sort=created&direction=asc&per_page=100" \
  --jq '.[] | select(.user.login == "dependabot[bot]" and (.head.ref | startswith("dependabot/npm_and_yarn/"))) | .number')
while read -r number; do
  [[ -n $number ]] || continue
  inspect
  [[ $mode == --apply ]] || continue
  endpoint="repos/$repo/pulls/$number"
  case $decision in
    update)
      GH_TOKEN=$APP_TOKEN gh api --silent -X PUT "$endpoint/update-branch" -f expected_head_sha="$head"
      exit 0
      ;;
    approve)
      tested=$head
      gh api --silent -X POST "$endpoint/reviews" -f event=APPROVE -f commit_id="$tested"
      inspect
      [[ $head == "$tested" && $decision == merge ]] || continue
      ;;
    merge) ;;
    *) continue ;;
  esac
  GH_TOKEN=$APP_TOKEN gh api -X PUT "$endpoint/merge" -f sha="$head" -f merge_method=merge |
    jq -e '.merged == true' > /dev/null
  exit 0
done <<< "$prs"
