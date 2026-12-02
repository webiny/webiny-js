import { createWorkflow } from "github-actions-wac";
import { createJob } from "./jobs/index.js";

// A patch release PR (base `release/x.y.z-base`) is never merged. Once the version is published,
// the PR is closed and the changes go back to `next` through a back merge PR made by hand,
// because that merge always differs from the release PR's diff.
export const closePatchReleasePr = createWorkflow({
    name: "Close Patch Release PR",
    on: {
        release: {
            types: ["published"]
        }
    },
    jobs: {
        closePr: createJob({
            name: "Close patch release PR",
            if: "${{ !github.event.release.prerelease }}",
            checkout: false,
            steps: [
                {
                    name: "Close PR",
                    env: {
                        GH_TOKEN: "${{ secrets.GH_TOKEN }}",
                        REPO: "${{ github.repository }}",
                        TAG: "${{ github.event.release.tag_name }}"
                    },
                    run: [
                        "set -euo pipefail",
                        'VERSION="${TAG#v}"',
                        "",
                        "# Patch releases only. A minor (x.y.0) release PR targets next and is merged.",
                        'if ! printf "%s" "$VERSION" | grep -Eq "^6\\.[0-9]+\\.[1-9][0-9]*$"; then',
                        '  echo "$TAG is not a patch release; nothing to close."',
                        "  exit 0",
                        "fi",
                        "",
                        'PR_NUMBER=$(gh pr list --repo "$REPO" --state open --head "release/${VERSION}" --base "release/${VERSION}-base" --json number --jq ".[0].number")',
                        'if [ -z "$PR_NUMBER" ]; then',
                        '  echo "No open release PR for $VERSION."',
                        "  exit 0",
                        "fi",
                        "",
                        'gh pr close "$PR_NUMBER" --repo "$REPO" --comment "${VERSION} is released. Closing; the back merge to next is done in a separate PR."',
                        'echo "Closed release PR #$PR_NUMBER for $VERSION."'
                    ].join("\n")
                }
            ]
        })
    }
});
