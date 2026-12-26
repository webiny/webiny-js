import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import { createUserContext } from "~tests/api/__helpers/userContext.js";
import { createPage } from "~tests/api/__helpers/pages.js";
import { requestPageReview } from "~tests/api/__helpers/engine.js";
import { STEP_ID } from "~tests/api/__helpers/engine.js";
import { storeWbWorkflow } from "~tests/api/__helpers/engine.js";
import { createCmsReview } from "~tests/api/__helpers/cmsReview.js";
import { FAILED_REASON } from "~tests/api/__helpers/seeds.js";
import { seedFailedAutomationStep } from "~tests/api/__helpers/seeds.js";
import { registerTestUsers } from "~tests/api/__helpers/FakeListUsers.js";
import { folderLevels } from "~tests/api/__helpers/FakeFolderLevelPermissions.js";
import { countEngineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { engineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { registerTestAutomation } from "~tests/api/__helpers/TestAutomationDefinition.js";
import { registerFakeTaskService } from "~tests/api/__helpers/FakeTaskService.js";
import { resetFakeTasks } from "~tests/api/__helpers/FakeTaskService.js";
import { registerFakeGetTask } from "~tests/api/__helpers/FakeGetTask.js";
import { REQUESTER } from "~tests/api/__helpers/identities.js";
import { REVIEWER } from "~tests/api/__helpers/identities.js";
import { WB_READER } from "~tests/api/__helpers/identities.js";
import { WB_WRITER } from "~tests/api/__helpers/identities.js";
import { asGraphQLUser } from "~tests/api/__helpers/graphql.js";
import { GET_REVIEW } from "~tests/api/__helpers/graphql.js";
import { RESTART_STEP } from "~tests/api/__helpers/graphql.js";

const CANDIDATE_PERMISSIONS: Record<string, SecurityPermission[]> = {
    [REQUESTER.id]: WB_WRITER,
    [REVIEWER.id]: WB_READER
};

const graphQLUserFor = (identity: IdentityData | null, permissions: SecurityPermission[]) => {
    return asGraphQLUser({
        identity,
        permissions,
        permissionsByIdentity: CANDIDATE_PERMISSIONS,
        legacyPlugins: [
            registerTestUsers,
            registerTestAutomation,
            registerFakeTaskService,
            registerFakeGetTask,
            countEngineCalls
        ]
    });
};

const run = async (
    user: ReturnType<typeof asGraphQLUser>,
    query: string,
    variables?: Record<string, unknown>
) => {
    const body = await user.run(query, variables);
    expect(body.errors).toBeUndefined();
    return body.data.workflows;
};

const createScenario = async () => {
    const admin = await createUserContext({
        legacyPlugins: [registerTestUsers],
        permissionsByIdentity: CANDIDATE_PERMISSIONS
    });
    await storeWbWorkflow(admin);
    const page = await createPage(admin, { title: "Page A" });
    const review = await seedFailedAutomationStep(admin, await requestPageReview(admin, page));
    return { admin, review };
};

describe("WB restart GraphQL", () => {
    beforeEach(() => {
        engineCalls.length = 0;
        resetFakeTasks();
    });

    afterEach(() => {
        folderLevels.clear();
    });

    it("restarts a failed step and returns the new run data", async () => {
        const { review } = await createScenario();
        const requester = graphQLUserFor(REQUESTER, WB_WRITER);

        const before = await run(requester, GET_REVIEW, { id: review.id });
        const restarted = await run(requester, RESTART_STEP, {
            reviewId: review.id,
            stepId: STEP_ID
        });
        const after = await run(requester, GET_REVIEW, { id: review.id });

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
        const reviewer = graphQLUserFor(REVIEWER, WB_READER);

        const refused = await run(reviewer, RESTART_STEP, { reviewId: review.id, stepId: STEP_ID });
        const flags = await run(reviewer, GET_REVIEW, { id: review.id });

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
        const requester = graphQLUserFor(REQUESTER, WB_WRITER);
        await run(requester, RESTART_STEP, { reviewId: review.id, stepId: STEP_ID });

        const again = await run(requester, RESTART_STEP, { reviewId: review.id, stepId: STEP_ID });

        expect(again.restartReviewStep.data).toBeNull();
        expect(again.restartReviewStep.error).toMatchObject({
            code: "Workflows/Review/InvalidState",
            data: { transition: "restart" }
        });
    });

    it("reports a Headless CMS review as not found and leaves it unchanged", async () => {
        const cmsReview = await createCmsReview(await createUserContext());
        const requester = graphQLUserFor(REQUESTER, WB_WRITER);

        const result = await run(requester, RESTART_STEP, {
            reviewId: cmsReview.id,
            stepId: STEP_ID
        });

        expect(result.restartReviewStep.data).toBeNull();
        expect(result.restartReviewStep.error).toMatchObject({
            code: "Workflows/Review/NotFound",
            data: { id: cmsReview.id }
        });
        expect(engineCalls).not.toContain("RestartReviewStep");
    });

    it("refuses an anonymous identity", async () => {
        const { review } = await createScenario();
        const anonymous = graphQLUserFor(null, []);

        const result = await run(anonymous, RESTART_STEP, { reviewId: review.id, stepId: STEP_ID });

        expect(result.restartReviewStep.error.code).toBe("Security/Identity/NotAuthenticated");
    });
});
