import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { CreateEntryRevisionFromUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntryRevisionFrom/index.js";
import { DeleteWorkflowUseCase } from "@webiny/workflows/api/features/workflow/DeleteWorkflow/index.js";
import { WorkflowBypassService } from "@webiny/workflows/api/features/bypass/WorkflowBypassService/index.js";
import { ADMIN_ACTOR } from "~tests/api/__workflows/workflow.js";
import { createWorkflowValues } from "~tests/api/__workflows/workflow.js";
import { storeWorkflow } from "~tests/api/__workflows/workflow.js";
import { createAuthorEntry } from "~tests/api/__helpers/entries.js";
import { expectOk } from "~tests/api/__helpers/entries.js";
import { getAuthorModel } from "~tests/api/__helpers/entries.js";
import { createTestContext } from "~tests/api/__helpers/testContext.js";
import { countEngineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { engineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { failGetActiveTargetReview } from "~tests/api/__helpers/FailingGetActiveTargetReview.js";
import { failGetBoundWorkflow } from "~tests/api/__helpers/FailingGetBoundWorkflow.js";
import { approveEntryReview } from "~tests/api/__helpers/engine.js";
import { cancelEntryReview } from "~tests/api/__helpers/engine.js";
import { readEntry } from "~tests/api/__helpers/engine.js";
import { rejectEntryReview } from "~tests/api/__helpers/engine.js";
import { requestEntryReview } from "~tests/api/__helpers/engine.js";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";

const createWorkflowContext = async (legacyPlugins: unknown[] = []) => {
    const context = await createTestContext({ withWorkflow: false, legacyPlugins });
    const workflow = expectOk(await storeWorkflow(context));
    return { context, workflow };
};

const createUnboundContext = async (legacyPlugins: unknown[] = []) => {
    return createTestContext({ withWorkflow: false, legacyPlugins });
};

const updateName = async (context: CmsContext, revisionId: string, name: string) => {
    const model = await getAuthorModel(context);
    return context.container.resolve(UpdateEntryUseCase).execute(model, revisionId, {
        values: { name }
    });
};

beforeEach(() => {
    engineCalls.length = 0;
});

describe("Revision create and save block", () => {
    it("starts a new revision without system.workflow", async () => {
        const { context } = await createWorkflowContext();
        const entry = await createAuthorEntry(context, { name: "Ann" });
        const review = await requestEntryReview(context, entry);
        await approveEntryReview(context, review);
        const model = await getAuthorModel(context);

        const revision = expectOk(
            await context.container
                .resolve(CreateEntryRevisionFromUseCase)
                .execute(model, entry.id, { values: {} })
        );

        expect(revision.system?.workflow).toBeNull();
        expect((await readEntry(context, revision.id)).system?.workflow).toBeNull();
        expect((await readEntry(context, entry.id)).system?.workflow?.reviewState).toBe("approved");
    });

    it("blocks updating a revision under review and allows it after cancel", async () => {
        const { context } = await createWorkflowContext();
        const entry = await createAuthorEntry(context, { name: "Ann" });
        const review = await requestEntryReview(context, entry);

        const blocked = await updateName(context, entry.id, "Changed");
        await cancelEntryReview(context, review);
        const allowed = await updateName(context, entry.id, "Changed");

        expect(blocked.isFail()).toBe(true);
        expect(blocked.error.code).toBe("Workflows/Review/TargetLocked");
        expect(blocked.error.data).toEqual({
            reviewId: review.id,
            model: "cms.author",
            targetRevisionId: entry.id,
            reviewState: "inProgress",
            action: "update"
        });
        expect(allowed.isOk()).toBe(true);
    });

    it("lets the save through while the bypass is active, and only then", async () => {
        const { context } = await createWorkflowContext();
        const entry = await createAuthorEntry(context, { name: "Ann" });
        const review = await requestEntryReview(context, entry);
        const bypass = context.container.resolve(WorkflowBypassService);

        const bypassed = await bypass.run(() => updateName(context, entry.id, "By automation"));
        const blockedAfter = await updateName(context, entry.id, "By someone else");

        expect(bypassed.isOk()).toBe(true);
        expect((await readEntry(context, entry.id)).values.name).toBe("By automation");
        expect(blockedAfter.isFail()).toBe(true);
        expect(blockedAfter.error.code).toBe("Workflows/Review/TargetLocked");
        expect(blockedAfter.error.data).toMatchObject({ reviewId: review.id, action: "update" });
    });

    it("blocks the save again after a bypassed callback throws (finally)", async () => {
        const { context } = await createWorkflowContext();
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await requestEntryReview(context, entry);
        const bypass = context.container.resolve(WorkflowBypassService);

        await expect(
            bypass.run(async () => {
                throw new Error("automation failed");
            })
        ).rejects.toThrow("automation failed");
        const blocked = await updateName(context, entry.id, "Changed");

        expect(blocked.isFail()).toBe(true);
        expect(blocked.error.code).toBe("Workflows/Review/TargetLocked");
    });

    it("does not look up the binding or the review while the bypass is active", async () => {
        const { context } = await createWorkflowContext([countEngineCalls]);
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await requestEntryReview(context, entry);
        engineCalls.length = 0;
        const bypass = context.container.resolve(WorkflowBypassService);

        await bypass.run(() => updateName(context, entry.id, "By automation"));
        const bypassedCalls = [...engineCalls];
        engineCalls.length = 0;
        const blocked = await updateName(context, entry.id, "By a person");

        expect(bypassedCalls).toEqual([]);
        expect(blocked.error.code).toBe("Workflows/Review/TargetLocked");
        expect(engineCalls).toEqual(
            expect.arrayContaining(["GetBoundWorkflow", "GetActiveTargetReview"])
        );
    });

    it("keeps approved and rejected revisions locked", async () => {
        const { context } = await createWorkflowContext();
        const approvedEntry = await createAuthorEntry(context, { name: "Approved" });
        const rejectedEntry = await createAuthorEntry(context, { name: "Rejected" });
        await approveEntryReview(context, await requestEntryReview(context, approvedEntry));
        await rejectEntryReview(context, await requestEntryReview(context, rejectedEntry));

        const approved = await updateName(context, approvedEntry.id, "Changed");
        const rejected = await updateName(context, rejectedEntry.id, "Changed");

        expect(approved.error.code).toBe("Workflows/Review/TargetLocked");
        expect(approved.error.data).toMatchObject({ reviewState: "approved" });
        expect(rejected.error.code).toBe("Workflows/Review/TargetLocked");
        expect(rejected.error.data).toMatchObject({ reviewState: "rejected" });
    });

    it("does not block saving workflows and reviews", async () => {
        const { context, workflow } = await createWorkflowContext();
        const entry = await createAuthorEntry(context, { name: "Ann" });
        const review = await requestEntryReview(context, entry);

        const storedAgain = await storeWorkflow(
            context,
            { ...createWorkflowValues(), name: "Renamed workflow" },
            workflow.savedOn
        );
        const approved = await approveEntryReview(context, review);

        expect(storedAgain.isOk()).toBe(true);
        expect(approved.state).toBe("approved");
    });

    it("updates entries of a model without reviews", async () => {
        const { context } = await createWorkflowContext();
        const entry = await createAuthorEntry(context, { name: "Ann" });

        const updated = await updateName(context, entry.id, "Changed");

        expect(updated.isOk()).toBe(true);
    });

    it("updates entries of an unbound model even when the review lookup fails", async () => {
        const context = await createUnboundContext([failGetActiveTargetReview]);
        const entry = await createAuthorEntry(context, { name: "Ann" });

        const updated = await updateName(context, entry.id, "Changed");

        expect(updated.isOk()).toBe(true);
    });

    it("stops locking an approved revision once its workflow is deleted", async () => {
        const { context, workflow } = await createWorkflowContext();
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await approveEntryReview(context, await requestEntryReview(context, entry));
        expectOk(
            await context.container
                .resolve(DeleteWorkflowUseCase)
                .execute({ id: workflow.id, actor: ADMIN_ACTOR })
        );

        const updated = await updateName(context, entry.id, "Changed");

        expect(updated.isOk()).toBe(true);
    });

    it("blocks updates when the review lookup fails (fail closed)", async () => {
        const { context } = await createWorkflowContext([failGetActiveTargetReview]);
        const entry = await createAuthorEntry(context, { name: "Ann" });

        const blocked = await updateName(context, entry.id, "Changed");

        expect(blocked.isFail()).toBe(true);
        expect(blocked.error.code).toBe("Workflows/Review/PersistenceError");
    });

    it("blocks updates when the workflow lookup fails (fail closed, A38)", async () => {
        const context = await createUnboundContext([failGetBoundWorkflow]);
        const entry = await createAuthorEntry(context, { name: "Ann" });

        const blocked = await updateName(context, entry.id, "Changed");

        expect(blocked.isFail()).toBe(true);
        expect(blocked.error.code).toBe("Workflows/Workflow/PersistenceError");
    });

    it("updates a private model's entry without looking up its binding", async () => {
        const context = await createTestContext({
            privateModel: true,
            withWorkflow: false,
            legacyPlugins: [countEngineCalls]
        });
        const entry = await createAuthorEntry(context, { name: "Ann" });

        const updated = await updateName(context, entry.id, "Changed");

        expect(updated.isOk()).toBe(true);
        expect(engineCalls).toEqual([]);
    });

    it("creates a revision of a private model's entry without a review state", async () => {
        const context = await createTestContext({ privateModel: true, withWorkflow: false });
        const entry = await createAuthorEntry(context, { name: "Ann" });
        const model = await getAuthorModel(context);

        const revision = expectOk(
            await context.container
                .resolve(CreateEntryRevisionFromUseCase)
                .execute(model, entry.id, { values: {} })
        );

        expect(revision.system?.workflow).toBeNull();
    });
});
