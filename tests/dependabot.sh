#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

# Replay the GitHub responses at the CLI boundary. No credentials or network.
export GH_TOKEN=reviewer APP_TOKEN=merger APP_SLUG=merger
pr=$(jq -n '
  def commit($oid; $author; $parents):
    {commit: {oid: $oid, author: {user: {login: $author}},
      signature: {isValid: true, wasSignedByGitHub: true},
      parents: {totalCount: ($parents | length), nodes: ($parents | map({oid: .}))}}};
  def check:
    {name: ., status: "COMPLETED", conclusion: "SUCCESS", isRequired: true,
     checkSuite: {app: {slug: "github-actions"}}};
  {state: "OPEN", isDraft: false, author: {__typename: "Bot", login: "dependabot"},
   baseRefName: "master", baseRefOid: "base", headRefName: "dependabot/npm_and_yarn/motion-15",
   headRefOid: "tested", headRepository: {nameWithOwner: "TajibSmajlovic/moj-dzemat"},
   mergeable: "MERGEABLE", mergeStateStatus: "BLOCKED", reviewDecision: "REVIEW_REQUIRED",
   latestReviews: {pageInfo: {hasNextPage: false}, nodes: []},
   reviewThreads: {pageInfo: {hasNextPage: false}, nodes: []},
   files: {nodes: [{path: "package-lock.json", changeType: "MODIFIED"}]},
   commits: {totalCount: 1, nodes: [commit("tested"; "dependabot[bot]"; ["base"])]},
   headRef: {target: {oid: "tested", statusCheckRollup: {contexts: {
     pageInfo: {hasNextPage: false},
     nodes: (["Lint · Typecheck · Format · Build", "Unit · Integration",
              "Playwright PWA production", "Storybook · Playwright e2e"] | map(check)) +
            [{name: "CodeQL", status: "COMPLETED", conclusion: "NEUTRAL", isRequired: false}]
   }}}}}
')
updated=$(jq '
  .headRefOid = "new" | .headRef.target.oid = "new" | .baseRefOid = "latest" |
  .commits.totalCount = 2 |
  .commits.nodes += [{commit: {oid: "new", author: {user: {login: "merger[bot]"}},
    signature: {isValid: true, wasSignedByGitHub: true},
    parents: {totalCount: 2, nodes: [{oid:"tested"}, {oid:"latest"}]}}}]
' <<< "$pr")

gh() {
  case "$2" in
    --paginate) printf '%s\n' "$numbers" ;;
    graphql)
      local current=$first
      if [[ $4 == number=2 ]]; then current=$second; fi
      if [[ $4 == "number=$approved" ]]; then
        current=$(jq ".reviewDecision = \"APPROVED\" | .mergeStateStatus = \"CLEAN\" | $after" <<< "$current")
      fi
      jq '{data: {repository: {pullRequest: .}}}' <<< "$current"
      ;;
    --silent)
      echo "$GH_TOKEN $4 ${5##*pulls/} ${*:6}" >&3
      approved=${5%/reviews}
      approved=${approved##*/}
      ;;
    -X)
      echo "$GH_TOKEN $3 ${4##*pulls/} ${*:5}" >&3
      echo '{"merged":true}'
      ;;
    *) exit 1 ;;
  esac
}

run_queue() (
  local first=$1 second=${2:-} numbers=1 approved='' after=${3:-.}
  if [[ -n $second ]]; then numbers=$'1\n2'; fi
  source scripts/dependabot/run.sh --apply 3>&1 >/dev/null
)

expect() {
  if [[ $1 != "$2" ]]; then
    printf 'Expected\n%s\nGot\n%s\n' "$2" "$1" >&2
    exit 1
  fi
}

approve="reviewer POST 1/reviews -f event=APPROVE -f commit_id=tested"
merge="merger PUT 1/merge -f sha=tested -f merge_method=merge"
expect "$(run_queue "$pr" "$pr")" "$approve
$merge"
expect "$(run_queue "$(jq '.baseRefOid = "latest"' <<< "$pr")")" \
  "merger PUT 1/update-branch -f expected_head_sha=tested"
expect "$(run_queue "$updated")" "reviewer POST 1/reviews -f event=APPROVE -f commit_id=new
merger PUT 1/merge -f sha=new -f merge_method=merge"
ready=$(jq '.reviewDecision = "APPROVED" | .mergeStateStatus = "CLEAN"' <<< "$pr")
expect "$(run_queue "$ready")" "$merge"
expect "$(run_queue "$pr" "" '.headRefOid = "replaced"')" "$approve"

merge_second="merger PUT 2/merge -f sha=tested -f merge_method=merge"
expect "$(run_queue "$(jq '.reviewDecision = "APPROVED"' <<< "$updated")" "$ready")" "$merge_second"
expect "$(run_queue "$pr" "$ready" '.mergeStateStatus = "BLOCKED"')" "$approve
$merge_second"

# Visual review deliberately skips only its comment job on Dependabot PRs.
with_comment=$(jq '.headRef.target.statusCheckRollup.contexts.nodes += [{
  name:"Update the PR comment", isRequired:false, status:"COMPLETED", conclusion:"SKIPPED",
  checkSuite:{app:{slug:"github-actions"}, workflowRun:{event:"pull_request",
    workflow:{url:"https://github.com/TajibSmajlovic/moj-dzemat/actions/workflows/visual-review.yml"}}}
}]' <<< "$pr")
expect "$(run_queue "$with_comment")" "$approve
$merge"
for change in '.isRequired = true' '.conclusion = "FAILURE"' '.name = "Compare Storybook screenshots"' \
  '.checkSuite.app.slug = "other"' '.checkSuite.workflowRun.workflow.url = "other"'; do
  rejected=$(jq ".headRef.target.statusCheckRollup.contexts.nodes[-1] |= ($change)" <<< "$with_comment")
  expect "$(run_queue "$rejected" "$ready")" "$merge_second"
done

# An ineligible PR stays open without blocking an independent passing PR.
for change in '.author.__typename = "User"' '.headRepository.nameWithOwner = "someone/fork"' \
  '.files.nodes[0].path = ".github/workflows/ci.yml"' '.headRefName = "dependabot/github_actions/checkout"' \
  '.commits.nodes[0].commit.signature.isValid = false' '.commits.nodes[1].commit.author.user.login = "human"' \
  '.reviewDecision = "CHANGES_REQUESTED"' '.isDraft = true' '.mergeable = "CONFLICTING"' \
  '.latestReviews.nodes = [{author:{login:"github-actions"}, commit:{oid:"new"}, state:"APPROVED"}]' \
  '.reviewThreads.nodes = [{isResolved:false}]' '.headRef.target.statusCheckRollup = null' \
  '.headRef.target.statusCheckRollup.contexts.pageInfo.hasNextPage = true' \
  '.headRef.target.statusCheckRollup.contexts.nodes[0].conclusion = "FAILURE"' \
  '.headRef.target.statusCheckRollup.contexts.nodes[0].conclusion = "NEUTRAL"' \
  '.headRef.target.statusCheckRollup.contexts.nodes[0].status = "IN_PROGRESS"' \
  'del(.headRef.target.statusCheckRollup.contexts.nodes[1])' \
  '.headRef.target.statusCheckRollup.contexts.nodes[4].conclusion = "CANCELLED"' \
  '.headRef.target.statusCheckRollup.contexts.nodes[4].conclusion = "FAILURE"' \
  '.headRef.target.statusCheckRollup.contexts.nodes[0].checkSuite.app.slug = "other"'; do
  expect "$(run_queue "$(jq "$change" <<< "$updated")" "$pr")" \
    "reviewer POST 2/reviews -f event=APPROVE -f commit_id=tested
merger PUT 2/merge -f sha=tested -f merge_method=merge"
done
echo "Dependabot queue tests passed"
