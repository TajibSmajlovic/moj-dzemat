# Only the original Dependabot commit and GitHub's signed updates from master
# may carry a bot approval. A human fix goes through normal review.
def trusted_history:
  .headRefOid as $head |
  .commits | [.nodes[].commit] as $commits |
  .totalCount == ($commits | length) and
  $commits[-1].oid == $head and
  all($commits[]; .signature.isValid == true and .signature.wasSignedByGitHub == true) and
  $commits[0].author.user.login == "dependabot[bot]" and
  $commits[0].parents.totalCount == 1 and
  all(range(1; $commits | length); . as $i |
    $commits[$i] | .author.user.login == ($app + "[bot]") and
    .parents.totalCount == 2 and .parents.nodes[0].oid == $commits[$i-1].oid);

def npm_update:
  .state == "OPEN" and .isDraft == false and
  .author.__typename == "Bot" and .author.login == "dependabot" and
  .baseRefName == "master" and .headRepository.nameWithOwner == "TajibSmajlovic/moj-dzemat" and
  (.headRefName | startswith("dependabot/npm_and_yarn/")) and
  (.files.nodes | length > 0 and all(.[];
    .changeType == "MODIFIED" and (.path == "package.json" or .path == "package-lock.json"))) and
  .headRef.target.oid == .headRefOid and trusted_history;

def skipped_visual_comment:
  .conclusion == "SKIPPED" and .name == "Update the PR comment" and
  .checkSuite.app.slug == "github-actions" and
  .checkSuite.workflowRun.event == "pull_request" and
  .checkSuite.workflowRun.workflow.url == "https://github.com/TajibSmajlovic/moj-dzemat/actions/workflows/visual-review.yml";

def green:
  .headRef.target.statusCheckRollup.contexts |
  .pageInfo.hasNextPage == false and
  all(.nodes[];
    .state == "SUCCESS" or
    (.status == "COMPLETED" and
      (.conclusion == "SUCCESS" or
       (.isRequired == false and (.conclusion == "NEUTRAL" or skipped_visual_comment))))) and
  (["Lint · Typecheck · Format · Build", "Unit · Integration",
    "Storybook · Playwright e2e", "Playwright PWA production"] -
   [.nodes[] | select(.isRequired and .checkSuite.app.slug == "github-actions") | .name] == []);

.data.repository.pullRequest |
if . == null or (npm_update | not) then "manual"
elif .mergeable != "MERGEABLE" or .reviewThreads.pageInfo.hasNextPage != false or
     any(.reviewThreads.nodes[]; .isResolved != true) or
     (.reviewDecision != "APPROVED" and .reviewDecision != "REVIEW_REQUIRED") then "blocked"
elif (green | not) then "checks"
elif .baseRefOid as $base | all(.commits.nodes[-1].commit.parents.nodes[]; .oid != $base) then "update"
elif .reviewDecision == "APPROVED" then
  if .mergeStateStatus == "CLEAN" then "merge" else "blocked" end
elif .headRefOid as $head | .latestReviews.pageInfo.hasNextPage != false or
     any(.latestReviews.nodes[]; .author.login == "github-actions" and
       .commit.oid == $head and (.state == "APPROVED" or .state == "DISMISSED")) then "blocked"
else "approve"
end
