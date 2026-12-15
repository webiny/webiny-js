import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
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
import { REASSIGNER } from "~tests/api/__helpers/identities.js";
import { REQUESTER } from "~tests/api/__helpers/identities.js";
import { REVIEWER } from "~tests/api/__helpers/identities.js";
import { CMS_READER } from "~tests/api/__helpers/permissions.js";
import { CMS_WRITER } from "~tests/api/__helpers/permissions.js";
import { WORKFLOWS_REASSIGN } from "~tests/api/__helpers/permissions.js";
import { folderLevels } from "~tests/api/__helpers/FakeFolderLevelPermissions.js";
import { countEngineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { engineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { throwingTargetRevisions } from "~tests/api/__helpers/ScriptedTargetReads.js";
import { scriptTargetReads } from "~tests/api/__helpers/ScriptedTargetReads.js";
import { throwingAccessChecks } from "~tests/api/__helpers/ThrowingCmsEntryAccess.js";
import { throwOnAccessChecks } from "~tests/api/__helpers/ThrowingCmsEntryAccess.js";
import { throwOnWorkflowsPermissions } from "~tests/api/__helpers/ThrowingWorkflowsPermissions.js";
import { failTargetSync } from "~tests/api/__helpers/FailingReviewTargetSync.js";
import { registerTestAutomation } from "~tests/api/__helpers/TestAutomationDefinition.js";
import { abortedTasks } from "~tests/api/__helpers/FakeTaskService.js";
import { resetFakeTasks } from "~tests/api/__helpers/FakeTaskService.js";
import { triggeredTasks } from "~tests/api/__helpers/FakeTaskService.js";
import { registerFakeGetTask } from "~tests/api/__helpers/FakeGetTask.js";
import { ReviewRepository } from "@webiny/workflows/api/domain/review/abstractions/ReviewRepository.js";
import type { ReviewData } from "@webiny/workflows/api/domain/review/types.js";
import { createExtraModelPlugins } from "~tests/api/__cms/extraModels.js";
import { AuthorizedRestartReviewStepUseCase } from "@webiny/workflows/api/features/review/AuthorizedRestartReviewStep/index.js";

const REQUESTER_PERMISSIONS = CMS_WRITER;
const REASSIGNER_PERMISSIONS = [WORKFLOWS_REASSIGN, ...CMS_READER];
const CANDIDATE_PERMISSIONS: Record<string, SecurityPermission[]> = {
    [REQUESTER.id]: CMS_WRITER,
    [REVIEWER.id]: CMS_READER
};

const createScenario = async () => {
    const admin = await createUserContext({
        legacyPlugins: [registerTestUsers],
        permissionsByIdentity: CANDIDATE_PERMISSIONS
    });
    expectOk(await storeWorkflow(admin));
    const entry = await createAuthorEntry(admin, { name: "Ann" });
    const lockedEntry = await createAuthorEntry(admin, {
        name: "Locked",
        folderId: "folder-locked"
    });
    const review = await seedFailedAutomationStep(admin, await requestEntryReview(admin, entry));
    const lockedReview = await seedFailedAutomationStep(
        admin,
        await requestEntryReview(admin, lockedEntry)
    );
    return { admin, review, lockedReview };
};

const asUser = (
    identity: IdentityData | null,
    permissions: SecurityPermission[],
    legacyPlugins: unknown[] = []
): Promise<CmsContext> => {
    return createUserContext({
        identity,
        permissions,
        permissionsByIdentity: CANDIDATE_PERMISSIONS,
        legacyPlugins: [
            ...createExtraModelPlugins(),
            registerTestUsers,
            registerTestAutomation,
            registerFakeGetTask,
            countEngineCalls,
            scriptTargetReads,
            throwOnAccessChecks,
            ...legacyPlugins
        ]
    });
};

const asRejected = async (context: CmsContext, review: ReviewData): Promise<ReviewData> => {
    return expectOk(
        await context.container.resolve(ReviewRepository).update({
            ...review,
            currentStepState: "rejected",
            steps: review.steps.map(step => ({ ...step, state: "rejected" as const }))
        })
    );
};

const restart = (context: CmsContext, reviewId: string, stepId: string = STEP_ID) => {
    return context.container
        .resolve(AuthorizedRestartReviewStepUseCase)
        .execute({ reviewId, stepId });
};

describe("CMS restart wrapper", () => {
    beforeEach(() => {
        engineCalls.length = 0;
        resetFakeTasks();
    });

    afterEach(() => {
        folderLevels.clear();
        throwingAccessChecks.clear();
        throwingTargetRevisions.clear();
    });

    it("restarts a failed step for the requester and re-reaches it as the requester", async () => {
        const { review } = await createScenario();
        const requester = await asUser(REQUESTER, REQUESTER_PERMISSIONS);

        const restarted = expectOk(await restart(requester, review.id));

        expect(restarted.currentStepState).toBe("inReview");
        expect(restarted.steps[0].taskId).toBe("task-1");
        expect(restarted.steps[0].runs).toEqual([
            expect.objectContaining({
                taskId: "task-old",
                outcome: "failed",
                reason: FAILED_REASON
            })
        ]);
        expect(triggeredTasks.map(task => task.identityId)).toEqual([REQUESTER.id]);
        expect(engineCalls).toContain("RestartReviewStep");
    });

    it("lets a viewer with reassign restart, and the task still runs as the requester", async () => {
        const { review } = await createScenario();
        const reassigner = await asUser(REASSIGNER, REASSIGNER_PERMISSIONS);

        const restarted = expectOk(await restart(reassigner, review.id));

        expect(restarted.currentStepState).toBe("inReview");
        expect(triggeredTasks.map(task => task.identityId)).toEqual([REQUESTER.id]);
    });

    it("refuses a viewer who is neither the requester nor a reassigner, before the engine", async () => {
        const { review } = await createScenario();
        const reviewer = await asUser(REVIEWER, CMS_READER);

        const result = await restart(reviewer, review.id);

        expect(result.error.code).toBe("Workflows/Workflow/NotAuthorized");
        expect(result.error.data).toEqual({ action: "restart a review step" });
        expect(engineCalls).not.toContain("RestartReviewStep");
        expect(triggeredTasks).toEqual([]);
    });

    it("refuses a requester without read access to the target, before the engine", async () => {
        const { lockedReview } = await createScenario();
        folderLevels.set("folder-locked", new Map([[REQUESTER.id, "no-access"]]));
        const requester = await asUser(REQUESTER, REQUESTER_PERMISSIONS);

        const result = await restart(requester, lockedReview.id);

        expect(result.error.code).toBe("Workflows/Workflow/NotAuthorized");
        expect(result.error.data).toEqual({ action: "restart a review step" });
        expect(engineCalls).not.toContain("RestartReviewStep");
    });

    it("passes the engine's state errors through unchanged and triggers nothing", async () => {
        const { admin, review } = await createScenario();
        const requester = await asUser(REQUESTER, REQUESTER_PERMISSIONS);
        const rejected = await asRejected(admin, review);

        const wrongStep = await restart(requester, review.id, "step-missing");
        const wrongState = await restart(requester, rejected.id);

        expect(wrongStep.error.code).toBe("Workflows/Review/StepNotCurrent");
        expect(wrongState.error.code).toBe("Workflows/Review/InvalidState");
        expect(wrongState.error.data).toMatchObject({ transition: "restart" });
        expect(engineCalls.filter(call => call === "RestartReviewStep")).toHaveLength(2);
        expect(triggeredTasks).toEqual([]);
    });

    it("passes a target sync error through unchanged, keeping the restarted review and the new task", async () => {
        const { review } = await createScenario();
        const requester = await asUser(REQUESTER, REQUESTER_PERMISSIONS, [failTargetSync]);

        const result = await restart(requester, review.id);

        expect(result.error.code).toBe("Workflows/Review/TargetSync");
        expect(triggeredTasks.map(task => task.id)).toEqual(["task-1"]);
        expect(abortedTasks).toEqual([]);
        const stored = expectOk(await requester.container.resolve(ReviewRepository).get(review.id));
        expect(stored.currentStepState).toBe("inReview");
        expect(stored.steps[0].taskId).toBe("task-1");
    });

    it("fails with a persistence error when the viewer's permissions fail to load", async () => {
        const { review } = await createScenario();
        const requester = await asUser(REQUESTER, REQUESTER_PERMISSIONS, [
            throwOnWorkflowsPermissions
        ]);

        const result = await restart(requester, review.id);

        expect(result.error.code).toBe("Workflows/Review/PersistenceError");
        expect(engineCalls).not.toContain("RestartReviewStep");
    });

    it("reports a Website Builder review as not found", async () => {
        const wbReview = await createWbReview();
        const requester = await asUser(REQUESTER, REQUESTER_PERMISSIONS);

        const result = await restart(requester, wbReview.id);

        expect(result.error.code).toBe("Workflows/Review/NotFound");
        expect(engineCalls).not.toContain("RestartReviewStep");
    });

    it("refuses an anonymous identity and fails with a persistence error when the read check throws", async () => {
        const { review } = await createScenario();
        const anonymous = await asUser(null, []);
        const requester = await asUser(REQUESTER, REQUESTER_PERMISSIONS);

        const refused = await restart(anonymous, review.id);
        throwingAccessChecks.add("canRead");
        engineCalls.length = 0;
        const failed = await restart(requester, review.id);

        expect(refused.error.code).toBe("Security/Identity/NotAuthenticated");
        expect(failed.error.code).toBe("Workflows/Review/PersistenceError");
        expect(engineCalls).toEqual(["GetReview"]);
    });
});
