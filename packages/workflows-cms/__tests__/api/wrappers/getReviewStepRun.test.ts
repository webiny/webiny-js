import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import { TaskDataStatus } from "@webiny/api-core/features/task/TaskService/index.js";
import { ReviewRepository } from "@webiny/workflows/api/domain/review/abstractions/ReviewRepository.js";
import type { ReviewData } from "@webiny/workflows/api/domain/review/types.js";
import type { ReviewStepRun } from "@webiny/workflows/api/domain/review/types.js";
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
import { EDITOR } from "~tests/api/__helpers/identities.js";
import { REASSIGNER } from "~tests/api/__helpers/identities.js";
import { REQUESTER } from "~tests/api/__helpers/identities.js";
import { REVIEWER } from "~tests/api/__helpers/identities.js";
import { CMS_READER } from "~tests/api/__helpers/permissions.js";
import { CMS_WRITER } from "~tests/api/__helpers/permissions.js";
import { WORKFLOWS_EDITOR } from "~tests/api/__helpers/permissions.js";
import { WORKFLOWS_REASSIGN } from "~tests/api/__helpers/permissions.js";
import { folderLevels } from "~tests/api/__helpers/FakeFolderLevelPermissions.js";
import { countEngineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { engineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { scriptTargetReads } from "~tests/api/__helpers/ScriptedTargetReads.js";
import { throwingAccessChecks } from "~tests/api/__helpers/ThrowingCmsEntryAccess.js";
import { throwOnAccessChecks } from "~tests/api/__helpers/ThrowingCmsEntryAccess.js";
import { registerTestAutomation } from "~tests/api/__helpers/TestAutomationDefinition.js";
import { resetFakeTasks } from "~tests/api/__helpers/FakeTaskService.js";
import { putScriptedTask } from "~tests/api/__helpers/ScriptedGetTask.js";
import { registerScriptedGetTask } from "~tests/api/__helpers/ScriptedGetTask.js";
import { resetScriptedTasks } from "~tests/api/__helpers/ScriptedGetTask.js";
import { scriptedTaskReads } from "~tests/api/__helpers/ScriptedGetTask.js";
import { createExtraModelPlugins } from "~tests/api/__cms/extraModels.js";
import { AuthorizedGetReviewStepRunUseCase } from "@webiny/workflows/api/features/review/AuthorizedGetReviewStepRun/index.js";

const EDITOR_PERMISSIONS = [WORKFLOWS_EDITOR, ...CMS_READER];
const REASSIGNER_PERMISSIONS = [WORKFLOWS_REASSIGN, ...CMS_READER];
const ACTION = { action: "view a step run" };

const CURRENT_TASK_ID = "task-old";
const CURRENT_STARTED = "2026-10-13T10:00:00.000Z";
const CURRENT_FINISHED = "2026-10-13T10:01:00.000Z";

const EARLIER_RUN: ReviewStepRun = {
    taskId: "task-earlier",
    startedOn: "2026-10-13T09:00:00.000Z",
    finishedOn: "2026-10-13T09:05:00.000Z",
    outcome: "failed",
    reason: "The automation was aborted."
};

const CANDIDATE_PERMISSIONS: Record<string, SecurityPermission[]> = {
    [REQUESTER.id]: CMS_WRITER,
    [REVIEWER.id]: CMS_READER
};

const withTasks = async (
    context: CmsContext,
    review: ReviewData,
    taskId: string,
    runs: ReviewStepRun[]
): Promise<ReviewData> => {
    const steps = review.steps.map(step => ({ ...step, taskId, runs }));
    return expectOk(await context.container.resolve(ReviewRepository).update({ ...review, steps }));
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
    const bobEntry = await createAuthorEntry(admin, { name: "Bob" });
    const seeded = await seedFailedAutomationStep(admin, await requestEntryReview(admin, entry));
    const review = await withTasks(admin, seeded, CURRENT_TASK_ID, [EARLIER_RUN]);
    const lockedSeeded = await seedFailedAutomationStep(
        admin,
        await requestEntryReview(admin, lockedEntry)
    );
    const lockedReview = await withTasks(admin, lockedSeeded, CURRENT_TASK_ID, []);
    const bobSeeded = await seedFailedAutomationStep(
        admin,
        await requestEntryReview(admin, bobEntry)
    );
    const bobReview = await withTasks(admin, bobSeeded, "task-bob", []);
    return { review, lockedReview, bobReview };
};

const asUser = (
    identity: IdentityData | null,
    permissions: SecurityPermission[]
): Promise<CmsContext> => {
    return createUserContext({
        identity,
        permissions,
        permissionsByIdentity: CANDIDATE_PERMISSIONS,
        legacyPlugins: [
            ...createExtraModelPlugins(),
            registerTestUsers,
            registerTestAutomation,
            countEngineCalls,
            scriptTargetReads,
            throwOnAccessChecks,
            registerScriptedGetTask
        ]
    });
};

const readStepRun = (context: CmsContext, reviewId: string, taskId: string) => {
    return context.container
        .resolve(AuthorizedGetReviewStepRunUseCase)
        .execute({ reviewId, stepId: STEP_ID, taskId });
};

describe("CMS step run wrapper", () => {
    beforeEach(() => {
        engineCalls.length = 0;
        resetFakeTasks();
        resetScriptedTasks();
    });

    afterEach(() => {
        folderLevels.clear();
        throwingAccessChecks.clear();
    });

    it("lets an editor read the current attempt", async () => {
        const { review } = await createScenario();
        putScriptedTask(CURRENT_TASK_ID, { status: TaskDataStatus.FAILED });
        const editor = await asUser(EDITOR, EDITOR_PERMISSIONS);

        const info = expectOk(await readStepRun(editor, review.id, CURRENT_TASK_ID));

        expect(info).toEqual({
            taskId: CURRENT_TASK_ID,
            status: "failed",
            startedOn: CURRENT_STARTED,
            finishedOn: CURRENT_FINISHED,
            iterations: 1,
            outcome: "failed",
            reason: FAILED_REASON
        });
        expect(engineCalls).toEqual(["GetReview", "GetReviewStepRun"]);
    });

    it("lets a viewer with reassign read an earlier attempt", async () => {
        const { review } = await createScenario();
        putScriptedTask("task-earlier", { status: TaskDataStatus.ABORTED });
        const reassigner = await asUser(REASSIGNER, REASSIGNER_PERMISSIONS);

        const info = expectOk(await readStepRun(reassigner, review.id, "task-earlier"));

        expect(info).toEqual({
            taskId: "task-earlier",
            status: "aborted",
            startedOn: EARLIER_RUN.startedOn,
            finishedOn: EARLIER_RUN.finishedOn,
            iterations: 1,
            outcome: "failed",
            reason: "The automation was aborted."
        });
    });

    it("refuses the requester and a reader without editor or reassign, before the engine and the task", async () => {
        const { review } = await createScenario();
        putScriptedTask(CURRENT_TASK_ID);
        const requester = await asUser(REQUESTER, CMS_WRITER);
        engineCalls.length = 0;

        const refusedRequester = await readStepRun(requester, review.id, CURRENT_TASK_ID);
        const reviewer = await asUser(REVIEWER, CMS_READER);
        const refusedReviewer = await readStepRun(reviewer, review.id, CURRENT_TASK_ID);

        expect(refusedRequester.error?.code).toBe("Workflows/Workflow/NotAuthorized");
        expect(refusedRequester.error?.data).toEqual(ACTION);
        expect(refusedRequester.error?.message).toBe("You are not allowed to view a step run.");
        expect(refusedReviewer.error?.code).toBe("Workflows/Workflow/NotAuthorized");
        expect(engineCalls).toEqual(["GetReview", "GetReview"]);
        expect(scriptedTaskReads.ids).toEqual([]);
    });

    it("refuses an editor without read access to the target, before the engine and the task", async () => {
        const { lockedReview } = await createScenario();
        putScriptedTask(CURRENT_TASK_ID);
        folderLevels.set("folder-locked", new Map([[EDITOR.id, "no-access"]]));
        const editor = await asUser(EDITOR, EDITOR_PERMISSIONS);

        const result = await readStepRun(editor, lockedReview.id, CURRENT_TASK_ID);

        expect(result.error?.code).toBe("Workflows/Workflow/NotAuthorized");
        expect(result.error?.data).toEqual(ACTION);
        expect(engineCalls).toEqual(["GetReview"]);
        expect(scriptedTaskReads.ids).toEqual([]);
    });

    it("reports a Website Builder review as not found", async () => {
        const wbReview = await createWbReview();
        const editor = await asUser(EDITOR, EDITOR_PERMISSIONS);

        const result = await readStepRun(editor, wbReview.id, CURRENT_TASK_ID);

        expect(result.error?.code).toBe("Workflows/Review/NotFound");
        expect(engineCalls).toEqual(["GetReview"]);
        expect(scriptedTaskReads.ids).toEqual([]);
    });

    it("refuses an anonymous identity", async () => {
        const { review } = await createScenario();
        const anonymous = await asUser(null, []);

        const result = await readStepRun(anonymous, review.id, CURRENT_TASK_ID);

        expect(result.error?.code).toBe("Security/Identity/NotAuthenticated");
        expect(scriptedTaskReads.ids).toEqual([]);
    });

    it("answers a task id that is not on the step with StepRunNotFound and reads no task", async () => {
        const { review } = await createScenario();
        putScriptedTask("task-unknown");
        const editor = await asUser(EDITOR, EDITOR_PERMISSIONS);

        const result = await readStepRun(editor, review.id, "task-unknown");

        expect(result.error?.code).toBe("Workflows/Review/StepRunNotFound");
        expect(result.error?.data).toEqual({
            reviewId: review.id,
            stepId: STEP_ID,
            taskId: "task-unknown"
        });
        expect(scriptedTaskReads.ids).toEqual([]);
    });

    it("answers another review's task id with StepRunNotFound and reads no task", async () => {
        const { review } = await createScenario();
        putScriptedTask("task-bob");
        const editor = await asUser(EDITOR, EDITOR_PERMISSIONS);

        const result = await readStepRun(editor, review.id, "task-bob");

        expect(result.error?.code).toBe("Workflows/Review/StepRunNotFound");
        expect(scriptedTaskReads.ids).toEqual([]);
    });

    it("answers null when the task record is gone", async () => {
        const { review } = await createScenario();
        const editor = await asUser(EDITOR, EDITOR_PERMISSIONS);

        const result = await readStepRun(editor, review.id, CURRENT_TASK_ID);

        expect(expectOk(result)).toBeNull();
        expect(scriptedTaskReads.ids).toEqual([CURRENT_TASK_ID]);
    });

    it("fails with a persistence error when the task read throws", async () => {
        const { review } = await createScenario();
        scriptedTaskReads.failure = new Error("The task store is down.");
        const editor = await asUser(EDITOR, EDITOR_PERMISSIONS);

        const result = await readStepRun(editor, review.id, CURRENT_TASK_ID);

        expect(result.error?.code).toBe("Workflows/Review/PersistenceError");
    });

    it("never returns the task's raw error, input or output", async () => {
        const { review } = await createScenario();
        putScriptedTask(CURRENT_TASK_ID, {
            status: TaskDataStatus.FAILED,
            input: { reviewId: review.id, stepId: STEP_ID, secret: "SECRET-INPUT" },
            output: {
                idWaits: 0,
                state: { secret: "SECRET-STATE" },
                error: { message: "SECRET-RAW-ERROR" }
            }
        });
        const editor = await asUser(EDITOR, EDITOR_PERMISSIONS);

        const info = expectOk(await readStepRun(editor, review.id, CURRENT_TASK_ID));

        expect(Object.keys(info ?? {}).sort()).toEqual([
            "finishedOn",
            "iterations",
            "outcome",
            "reason",
            "startedOn",
            "status",
            "taskId"
        ]);
        expect(JSON.stringify(info)).not.toContain("SECRET");
    });
});
