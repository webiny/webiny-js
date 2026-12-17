import { ACTION } from "../utils/index.js";
import { createWorkflow } from "github-actions-wac";
import { createJob } from "./createJob.js";
import { checkCommandStep, commandTriggeredIf } from "./checkCommand.js";
import { commandTriggeredCondition } from "./checkCommand.js";

interface CreateSlashCommandWorkflowParams {
    // The slash command that triggers the workflow, without the leading slash (e.g. "e2e").
    command: string;
    // Workflow display name.
    name: string;
    // Body of the initial comment posted on the PR when the command is triggered.
    comment: string;
    // When `true`, the `checkComment` job exposes the created comment's id as its
    // `comment-id` output (so later jobs can update that same comment).
    captureCommentId?: boolean;
    // Also run on pull requests from forks, which are refused otherwise. See checkCommandStep.
    allowForks?: boolean;
    // Token the status comment is posted with. Defaults to `GITHUB_TOKEN`, which posts it as
    // github-actions. A later job that edits the comment must use the same token.
    commentToken?: string;
    /*
     * Cancels a run of the same command on the same PR when a new one starts, e.g.
     * "beta-release". Only comments that are the command join this group. Every other comment
     * starts a run too, which is skipped, and it gets a group of its own. Without that, any
     * comment on the PR would cancel the command's run, including the status comment the run
     * posts itself when `commentToken` is a PAT (a PAT's comments start workflows,
     * `GITHUB_TOKEN`'s don't).
     */
    concurrencyGroup?: string;
    // Extra `createWorkflow` properties merged into the workflow (e.g. `env`, `concurrency`).
    workflow?: Record<string, any>;
    // Jobs that run after `checkComment` (which is prepended automatically).
    jobs: Record<string, any>;
}

/**
 * Builds a workflow triggered by a `/<command>` PR comment. It wires up the
 * standard `checkComment` gate job (permission check + eyes reaction via
 * `checkCommandStep`, exact-token `if` via `commandTriggeredIf`, and an initial
 * status comment), then appends the caller's `jobs`.
 */
export const createSlashCommandWorkflow = (params: CreateSlashCommandWorkflowParams) => {
    const {
        command,
        name,
        comment,
        captureCommentId,
        allowForks,
        commentToken,
        concurrencyGroup,
        workflow = {},
        jobs
    } = params;

    const createCommentInputs: Record<string, string> = {
        "issue-number": "${{ github.event.issue.number }}",
        body: comment
    };
    if (commentToken) {
        createCommentInputs.token = commentToken;
    }

    const checkComment = createJob({
        name: `Check comment for /${command}`,
        if: commandTriggeredIf(command),
        checkout: false,
        // The gate step reacts to the comment via the default GITHUB_TOKEN, and
        // create-or-update-comment posts a status comment with it unless `commentToken` is set -
        // so this job needs write access to the PR/issue. Merged on top of createJob's baseline
        // permissions.
        permissions: {
            "pull-requests": "write",
            issues: "write"
        },
        ...(captureCommentId
            ? { outputs: { "comment-id": "${{ steps.create-comment.outputs.comment-id }}" } }
            : {}),
        steps: [
            checkCommandStep({ command, allowForks }),
            {
                name: "Create comment",
                id: "create-comment",
                uses: ACTION.createOrUpdateComment,
                with: createCommentInputs
            }
        ]
    });

    const concurrency: Record<string, unknown> = {};
    if (concurrencyGroup) {
        const ownGroup = `format('${concurrencyGroup}-{0}', github.event.issue.number)`;
        concurrency.concurrency = {
            group: `\${{ ${commandTriggeredCondition(command)} && ${ownGroup} || github.run_id }}`,
            "cancel-in-progress": true
        };
    }

    return createWorkflow({
        name,
        // Only new comments. Without `types`, editing or deleting any PR comment also starts
        // a (skipped) run, and a skipped run still cancels an in-progress one that shares
        // its concurrency group.
        on: { issue_comment: { types: ["created"] } },
        ...concurrency,
        ...workflow,
        jobs: {
            checkComment,
            ...jobs
        }
    });
};
