import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import { storeWorkflow } from "~tests/api/__workflows/workflow.js";
import { createAuthorEntry } from "~tests/api/__helpers/entries.js";
import { expectOk } from "~tests/api/__helpers/entries.js";
import { requestEntryReview } from "~tests/api/__helpers/engine.js";
import { STEP_ID } from "~tests/api/__helpers/engine.js";
import { createUserContext } from "~tests/api/__helpers/userContext.js";
import { FAILED_REASON } from "~tests/api/__helpers/seeds.js";
import { seedFailedAutomationStep } from "~tests/api/__helpers/seeds.js";
import { createWbReview } from "~tests/api/__helpers/wbReview.js";
import { registerTestUsers } from "~tests/api/__helpers/FakeListUsers.js";
import { REQUESTER } from "~tests/api/__helpers/identities.js";
import { REVIEWER } from "~tests/api/__helpers/identities.js";
import { CMS_READER } from "~tests/api/__helpers/permissions.js";
import { CMS_WRITER } from "~tests/api/__helpers/permissions.js";
import { folderLevels } from "~tests/api/__helpers/FakeFolderLevelPermissions.js";
import { createGraphQLClient } from "~tests/api/__helpers/graphql.js";
import { type GraphQLClient } from "~tests/api/__helpers/graphql.js";
import { countEngineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { engineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { registerTestAutomation } from "~tests/api/__helpers/TestAutomationDefinition.js";
import { resetFakeTasks } from "~tests/api/__helpers/FakeTaskService.js";
import { registerFakeGetTask } from "~tests/api/__helpers/FakeGetTask.js";
import { createExtraModelPlugins } from "~tests/api/__cms/extraModels.js";

const CANDIDATE_PERMISSIONS: Record<string, SecurityPermission[]> = {
    [REQUESTER.id]: CMS_WRITER,
    [REVIEWER.id]: CMS_READER
};

const STEP_FIELDS = "id state comment taskId runs { taskId outcome reason }";

const RESTART_STEP = `
    mutation RestartStep($reviewId: ID!, $stepId: ID!) {
        workflows {
            restartReviewStep(reviewId: $reviewId, stepId: $stepId) {
                data { id currentStepState steps { ${STEP_FIELDS} } }
                error { code message data }
            }
        }
    }
`;

const GET_REVIEW_FLAGS = `
    query GetReviewFlags($id: ID!) {
        workflows {
            getReview(id: $id) {
                data {
                    review {
                        id
                        currentStepState
                    }
                    flags {
                        canRestart
                    }
                }
                error {
                    code
                    message
                    data
                }
            }
        }
    }
`;

const clientFor = (identity: IdentityData | null, permissions: SecurityPermission[]) => {
    return createGraphQLClient({
        identity,
        permissions,
        permissionsByIdentity: CANDIDATE_PERMISSIONS,
        legacyPlugins: [
            ...createExtraModelPlugins(),
            registerTestUsers,
            registerTestAutomation,
            registerFakeGetTask,
            countEngineCalls
        ]
    });
};

const run = async (client: GraphQLClient, query: string, variables?: Record<string, unknown>) => {
    const body = await client(query, variables);
    expect(body.errors).toBeUndefined();
    return body.data.workflows;
};

const createScenario = async () => {
    const admin = await createUserContext({
        legacyPlugins: [registerTestUsers],
        permissionsByIdentity: CANDIDATE_PERMISSIONS
    });
    expectOk(await storeWorkflow(admin));
    const entry = await createAuthorEntry(admin, { name: "Ann" });
    const review = await seedFailedAutomationStep(admin, await requestEntryReview(admin, entry));
    return { admin, review };
};

describe("CMS restart GraphQL", () => {
    beforeEach(() => {
        engineCalls.length = 0;
        resetFakeTasks();
    });

    afterEach(() => {
        folderLevels.clear();
    });

    it("restarts a failed step and returns the new run data", async () => {
        const { review } = await createScenario();
        const requester = clientFor(REQUESTER, CMS_WRITER);

        const before = await run(requester, GET_REVIEW_FLAGS, { id: review.id });
        const restarted = await run(requester, RESTART_STEP, {
            reviewId: review.id,
            stepId: STEP_ID
        });
        const after = await run(requester, GET_REVIEW_FLAGS, { id: review.id });

        expect(before.getReview.data.flags.canRestart).toBe(true);
        expect(restarted.restartReviewStep.error).toBeNull();
        expect(restarted.restartReviewStep.data).toMatchObject({
            id: review.id,
            currentStepState: "inReview"
        });
        expect(restarted.restartReviewStep.data.steps[0]).toMatchObject({
            taskId: "task-1",
            runs: [{ taskId: "task-old", outcome: "failed", reason: FAILED_REASON }]
        });
        expect(after.getReview.data.flags.canRestart).toBe(false);
    });

    it("returns the refusal with code and data for a viewer without reassign", async () => {
        const { review } = await createScenario();
        const reviewer = clientFor(REVIEWER, CMS_READER);

        const refused = await run(reviewer, RESTART_STEP, { reviewId: review.id, stepId: STEP_ID });
        const flags = await run(reviewer, GET_REVIEW_FLAGS, { id: review.id });

        expect(refused.restartReviewStep).toEqual({
            data: null,
            error: {
                code: "Workflows/Workflow/NotAuthorized",
                message: "You are not allowed to restart a review step.",
                data: { action: "restart a review step" }
            }
        });
        expect(flags.getReview.data.flags.canRestart).toBe(false);
        expect(engineCalls).not.toContain("RestartReviewStep");
    });

    it("returns the engine's invalid-state error for a step that is not failed", async () => {
        const { review } = await createScenario();
        const requester = clientFor(REQUESTER, CMS_WRITER);
        await run(requester, RESTART_STEP, { reviewId: review.id, stepId: STEP_ID });

        const again = await run(requester, RESTART_STEP, { reviewId: review.id, stepId: STEP_ID });

        expect(again.restartReviewStep.data).toBeNull();
        expect(again.restartReviewStep.error).toMatchObject({
            code: "Workflows/Review/InvalidState",
            data: { transition: "restart" }
        });
    });

    it("reports a Website Builder review as not found and leaves it unchanged", async () => {
        const wbReview = await createWbReview();
        const requester = clientFor(REQUESTER, CMS_WRITER);

        const result = await run(requester, RESTART_STEP, {
            reviewId: wbReview.id,
            stepId: STEP_ID
        });

        expect(result.restartReviewStep.data).toBeNull();
        expect(result.restartReviewStep.error).toMatchObject({
            code: "Workflows/Review/NotFound",
            data: { id: wbReview.id }
        });
        expect(engineCalls).not.toContain("RestartReviewStep");
    });

    it("refuses an anonymous identity", async () => {
        const { review } = await createScenario();
        const anonymous = clientFor(null, []);

        const result = await run(anonymous, RESTART_STEP, { reviewId: review.id, stepId: STEP_ID });

        expect(result.restartReviewStep.error.code).toBe("Security/Identity/NotAuthenticated");
    });
});
