import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Result } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import { ExecuteScheduledActionUseCase } from "@webiny/api-scheduler/exports/api/scheduler.js";
import { ScheduleActionUseCase } from "@webiny/api-scheduler/exports/api/scheduler.js";
import { type ScheduledActionType } from "@webiny/api-scheduler/exports/api/scheduler.js";
import { PublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/PublishEntry/index.js";
import { ScheduledPublishRun } from "~/features/publishRule/ScheduledPublishRun/index.js";
import { getAuthorModel } from "~tests/__helpers/entries.js";
import { ADMIN } from "~tests/__helpers/identities.js";
import { createAuthorEntry } from "~tests/__helpers/entries.js";
import { createTestContext } from "~tests/__helpers/testContext.js";
import { recordScheduleAction } from "~tests/__helpers/RecordingScheduleAction.js";
import { scheduledRequests } from "~tests/__helpers/RecordingScheduleAction.js";
import { countEngineCalls } from "~tests/__helpers/CountingEngineCalls.js";
import { engineCalls } from "~tests/__helpers/CountingEngineCalls.js";
import { failGetActiveTargetReview } from "~tests/__helpers/FailingGetActiveTargetReview.js";
import { approveEntryReview } from "~tests/__helpers/engine.js";
import { cancelEntryReview } from "~tests/__helpers/engine.js";
import { readEntry } from "~tests/__helpers/engine.js";
import { rejectEntryReview } from "~tests/__helpers/engine.js";
import { requestEntryReview } from "~tests/__helpers/engine.js";
import { savePublishingOverrides } from "~tests/__helpers/engine.js";

const schedule = async (
    context: CmsContext,
    entry: CmsEntry,
    actionType: ScheduledActionType,
    namespace = "Cms/Entry/author"
) => {
    return context.container.resolve(ScheduleActionUseCase).execute({
        tenant: "root",
        namespace,
        targetId: entry.id,
        actionType,
        scheduleFor: new Date(Date.now() + 60 * 60 * 1000)
    });
};

interface ScheduledRunTarget {
    model: CmsModel;
    revisionId: string;
}

interface ScheduledRunCapture {
    target: ScheduledRunTarget | null;
    result: Awaited<ReturnType<PublishEntryUseCase.Interface["execute"]>> | null;
    flagActive: boolean | null;
}

/** What the fake scheduled run saw; the test sets the target before it runs. */
const scheduledRun: ScheduledRunCapture = { target: null, result: null, flagActive: null };

/**
 * Stands in for the scheduler's run (the test context registers no scheduler, and the real one
 * swallows handler errors): publishes the target as the current identity and captures the result
 * and the scheduled-run flag. The workflows decorator wraps it.
 */
class FakeExecuteScheduledAction implements ExecuteScheduledActionUseCase.Interface {
    public constructor(
        private publishEntry: PublishEntryUseCase.Interface,
        private scheduledPublishRun: ScheduledPublishRun.Interface
    ) {}

    public async execute() {
        const target = scheduledRun.target!;
        scheduledRun.flagActive = this.scheduledPublishRun.isActive();
        scheduledRun.result = await this.publishEntry.execute(target.model, target.revisionId);
        return Result.ok();
    }
}

const fakeExecuteScheduledAction = (container: Container) => {
    container.register(
        ExecuteScheduledActionUseCase.createImplementation({
            implementation: FakeExecuteScheduledAction,
            dependencies: [PublishEntryUseCase, ScheduledPublishRun]
        })
    );
};

beforeEach(() => {
    scheduledRequests.length = 0;
    engineCalls.length = 0;
    scheduledRun.target = null;
    scheduledRun.result = null;
    scheduledRun.flagActive = null;
});

describe("CMS schedule publish rule", () => {
    it("schedules the publish of a revision with an approved review", async () => {
        const context = await createTestContext({ legacyPlugins: [recordScheduleAction] });
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await approveEntryReview(context, await requestEntryReview(context, entry));

        const result = await schedule(context, entry, "publish");

        expect(result.isOk()).toBe(true);
        expect(scheduledRequests).toHaveLength(1);
    });

    it("refuses to schedule the publish of a revision without a review", async () => {
        const context = await createTestContext({ legacyPlugins: [recordScheduleAction] });
        const entry = await createAuthorEntry(context, { name: "Ann" });

        const result = await schedule(context, entry, "publish");

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("Workflows/Review/PublishBlocked");
        expect(result.error.message).toBe(
            "This content can only be published after its review is approved. Request a review first."
        );
        expect(result.error.data).toEqual({
            model: "cms.author",
            targetRevisionId: entry.id,
            workflowId: "workflow-1",
            reviewState: null
        });
        expect(scheduledRequests).toHaveLength(0);
    });

    it("refuses to schedule the publish while the review is in progress or rejected", async () => {
        const context = await createTestContext({ legacyPlugins: [recordScheduleAction] });
        const inProgress = await createAuthorEntry(context, { name: "In progress" });
        const rejected = await createAuthorEntry(context, { name: "Rejected" });
        await requestEntryReview(context, inProgress);
        await rejectEntryReview(context, await requestEntryReview(context, rejected));

        const inProgressResult = await schedule(context, inProgress, "publish");
        const rejectedResult = await schedule(context, rejected, "publish");

        expect(inProgressResult.error.code).toBe("Workflows/Review/PublishBlocked");
        expect(inProgressResult.error.data).toMatchObject({ reviewState: "inProgress" });
        expect(rejectedResult.error.code).toBe("Workflows/Review/PublishBlocked");
        expect(rejectedResult.error.data).toMatchObject({ reviewState: "rejected" });
        expect(scheduledRequests).toHaveLength(0);
    });

    it("refuses to schedule the publish after the review was cancelled", async () => {
        const context = await createTestContext({ legacyPlugins: [recordScheduleAction] });
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await cancelEntryReview(context, await requestEntryReview(context, entry));

        const result = await schedule(context, entry, "publish");

        expect(result.error.code).toBe("Workflows/Review/PublishBlocked");
        expect(result.error.data).toMatchObject({ reviewState: null });
        expect(scheduledRequests).toHaveLength(0);
    });

    it("refuses to schedule the publish when the review lookup fails (fail closed)", async () => {
        const context = await createTestContext({
            legacyPlugins: [recordScheduleAction, failGetActiveTargetReview]
        });
        const entry = await createAuthorEntry(context, { name: "Ann" });

        const result = await schedule(context, entry, "publish");

        expect(result.error.code).toBe("Workflows/Review/Persistence");
        expect(scheduledRequests).toHaveLength(0);
    });

    it("schedules the publish on a model without a workflow", async () => {
        const context = await createTestContext({
            legacyPlugins: [recordScheduleAction],
            withWorkflow: false
        });
        const entry = await createAuthorEntry(context, { name: "Ann" });

        const result = await schedule(context, entry, "publish");

        expect(result.isOk()).toBe(true);
        expect(scheduledRequests).toHaveLength(1);
    });

    it("schedules the unpublish without a review", async () => {
        const context = await createTestContext({ legacyPlugins: [recordScheduleAction] });
        const entry = await createAuthorEntry(context, { name: "Ann" });

        const result = await schedule(context, entry, "unpublish");

        expect(result.isOk()).toBe(true);
        expect(scheduledRequests).toHaveLength(1);
    });

    it("leaves other namespaces and private models to their apps (R52)", async () => {
        const context = await createTestContext({
            legacyPlugins: [recordScheduleAction, countEngineCalls],
            privateModel: true,
            withWorkflow: false
        });
        const entry = await createAuthorEntry(context, { name: "Ann" });

        const privateModel = await schedule(context, entry, "publish");
        const otherNamespace = await schedule(context, entry, "publish", "Mailer/Message");

        expect(privateModel.isOk()).toBe(true);
        expect(otherNamespace.isOk()).toBe(true);
        expect(scheduledRequests).toHaveLength(2);
        expect(engineCalls).toEqual([]);
    });

    it("refuses to schedule for a listed user while the review is in progress", async () => {
        const context = await createTestContext({
            identity: ADMIN,
            legacyPlugins: [recordScheduleAction]
        });
        await savePublishingOverrides(context, [
            { userId: ADMIN.id, app: "cms", targets: ["author"] }
        ]);
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await requestEntryReview(context, entry);

        const result = await schedule(context, entry, "publish");

        expect(result.error.code).toBe("Workflows/Review/PublishBlocked");
        expect(scheduledRequests).toHaveLength(0);
    });

    it("refuses the override during a scheduled run", async () => {
        const context = await createTestContext({
            identity: ADMIN,
            legacyPlugins: [fakeExecuteScheduledAction]
        });
        await savePublishingOverrides(context, [
            { userId: ADMIN.id, app: "cms", targets: ["author"] }
        ]);
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await requestEntryReview(context, entry);
        scheduledRun.target = { model: await getAuthorModel(context), revisionId: entry.id };

        await context.container.resolve(ExecuteScheduledActionUseCase).execute({
            namespace: "Cms/Entry/author",
            tenant: "root",
            id: "schedule-1"
        });

        expect(scheduledRun.flagActive).toBe(true);
        expect(scheduledRun.result?.error?.code).toBe("Workflows/Review/PublishBlocked");
        expect((await readEntry(context, entry.id)).status).not.toBe("published");
    });
});
