import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { PublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/PublishEntry/index.js";
import { UnpublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UnpublishEntry/index.js";
import { RepublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/RepublishEntry/index.js";
import { WorkflowBypassService } from "@webiny/workflows/api/features/bypass/WorkflowBypassService/index.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { MoveEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/MoveEntry/index.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { CreateEntryRevisionFromUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntryRevisionFrom/index.js";
import { createAuthorEntry } from "~tests/api/__helpers/entries.js";
import { expectOk } from "~tests/api/__helpers/entries.js";
import { getAuthorModel } from "~tests/api/__helpers/entries.js";
import { createTestContext } from "~tests/api/__helpers/testContext.js";
import { CMS_PUBLISHER } from "~tests/api/__helpers/permissions.js";
import { WORKFLOWS_EDITOR } from "~tests/api/__helpers/permissions.js";
import { countEngineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { engineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { failGetBoundWorkflow } from "~tests/api/__helpers/FailingGetBoundWorkflow.js";
import { failGetActiveTargetReview } from "~tests/api/__helpers/FailingGetActiveTargetReview.js";
import { failListTargetReviews } from "~tests/api/__helpers/FailingListTargetReviews.js";
import { approveEntryReview } from "~tests/api/__helpers/engine.js";
import { cancelEntryReview } from "~tests/api/__helpers/engine.js";
import { readEntry } from "~tests/api/__helpers/engine.js";
import { rejectEntryReview } from "~tests/api/__helpers/engine.js";
import { requestEntryReview } from "~tests/api/__helpers/engine.js";

const WITHOUT_FORCE_PUBLISH = { permissions: [...CMS_PUBLISHER, WORKFLOWS_EDITOR] };

const PUBLISH_AND_UNPUBLISH = {
    permissions: [
        { name: "cms.contentModelGroup", rwd: "r" },
        { name: "cms.contentModel", rwd: "r" },
        { name: "cms.contentEntry", rwd: "rwd", pw: "pu" },
        WORKFLOWS_EDITOR
    ]
};

const publish = async (context: CmsContext, entry: CmsEntry) => {
    const model = await getAuthorModel(context);
    return context.container.resolve(PublishEntryUseCase).execute(model, entry.id);
};

const republish = async (context: CmsContext, entry: CmsEntry) => {
    const model = await getAuthorModel(context);
    return context.container.resolve(RepublishEntryUseCase).execute(model, entry.id);
};

const move = async (context: CmsContext, entry: CmsEntry, folderId: string) => {
    const model = await getAuthorModel(context);
    return context.container.resolve(MoveEntryUseCase).execute(model, entry.id, folderId);
};

const readFolderId = async (context: CmsContext, revisionId: string) => {
    return (await readEntry(context, revisionId)).location?.folderId;
};

beforeEach(() => {
    engineCalls.length = 0;
});

describe("CMS publish rule", () => {
    it("blocks publishing when the review lookup fails (fail closed)", async () => {
        const context = await createTestContext({ legacyPlugins: [failGetActiveTargetReview] });
        const entry = await createAuthorEntry(context, { name: "Ann" });

        const blocked = await publish(context, entry);

        expect(blocked.error.code).toBe("Workflows/Review/PersistenceError");
    });

    it("blocks publishing after the review was cancelled", async () => {
        const context = await createTestContext(WITHOUT_FORCE_PUBLISH);
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await cancelEntryReview(context, await requestEntryReview(context, entry));

        const blocked = await publish(context, entry);

        expect(blocked.error.code).toBe("Workflows/Review/PublishBlocked");
        expect(blocked.error.data).toMatchObject({ reviewState: null });
    });

    it("publishes normally on a model without a workflow", async () => {
        const context = await createTestContext({ withWorkflow: false });
        const entry = await createAuthorEntry(context, { name: "Ann" });

        const published = await publish(context, entry);

        expect(published.isOk()).toBe(true);
    });

    it("blocks publishing without a review", async () => {
        const context = await createTestContext(WITHOUT_FORCE_PUBLISH);
        const entry = await createAuthorEntry(context, { name: "Ann" });

        const blocked = await publish(context, entry);

        expect(blocked.isFail()).toBe(true);
        expect(blocked.error.code).toBe("Workflows/Review/PublishBlocked");
        expect(blocked.error.data).toEqual({
            model: "cms.author",
            targetRevisionId: entry.id,
            workflowId: "workflow-1",
            reviewState: null
        });
    });

    it("blocks publishing while the review is in progress or rejected", async () => {
        const context = await createTestContext(WITHOUT_FORCE_PUBLISH);
        const inProgress = await createAuthorEntry(context, { name: "In progress" });
        const rejected = await createAuthorEntry(context, { name: "Rejected" });
        await requestEntryReview(context, inProgress);
        await rejectEntryReview(context, await requestEntryReview(context, rejected));

        const inProgressResult = await publish(context, inProgress);
        const rejectedResult = await publish(context, rejected);

        expect(inProgressResult.error.code).toBe("Workflows/Review/PublishBlocked");
        expect(inProgressResult.error.data).toMatchObject({ reviewState: "inProgress" });
        expect(rejectedResult.error.code).toBe("Workflows/Review/PublishBlocked");
        expect(rejectedResult.error.data).toMatchObject({ reviewState: "rejected" });
    });

    it("publishes an approved revision and republishes it after unpublishing", async () => {
        const context = await createTestContext();
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await approveEntryReview(context, await requestEntryReview(context, entry));
        const model = await getAuthorModel(context);

        const published = await publish(context, entry);
        expectOk(await context.container.resolve(UnpublishEntryUseCase).execute(model, entry.id));
        const republished = await publish(context, entry);

        expect(published.isOk()).toBe(true);
        expect(republished.isOk()).toBe(true);
    });

    it("blocks publishing when the workflow lookup fails (fail closed)", async () => {
        const context = await createTestContext({
            legacyPlugins: [failGetBoundWorkflow],
            withWorkflow: false
        });
        const entry = await createAuthorEntry(context, { name: "Ann" });

        const blocked = await publish(context, entry);

        expect(blocked.isFail()).toBe(true);
        expect(blocked.error.code).toBe("Workflows/Workflow/PersistenceError");
    });

    it("refuses creating as published on a bound model without force publish", async () => {
        const context = await createTestContext(WITHOUT_FORCE_PUBLISH);
        const model = await getAuthorModel(context);
        const draft = await createAuthorEntry(context, { name: "Draft" });

        const created = await context.container.resolve(CreateEntryUseCase).execute(model, {
            values: { name: "Imported" },
            status: "published",
            location: { folderId: "root" }
        });
        const revision = await context.container
            .resolve(CreateEntryRevisionFromUseCase)
            .execute(model, draft.id, { values: {}, status: "published" });

        expect(created.isFail()).toBe(true);
        expect(created.error.code).toBe("Workflows/Review/PublishBlocked");
        expect(revision.isFail()).toBe(true);
        expect(revision.error.code).toBe("Workflows/Review/PublishBlocked");
    });

    it("creates entries and revisions as unpublished on a bound model without force publish", async () => {
        const context = await createTestContext(PUBLISH_AND_UNPUBLISH);
        const model = await getAuthorModel(context);
        const draft = await createAuthorEntry(context, { name: "Draft" });

        const created = await context.container.resolve(CreateEntryUseCase).execute(model, {
            values: { name: "Imported" },
            status: "unpublished",
            location: { folderId: "root" }
        });
        const revision = await context.container
            .resolve(CreateEntryRevisionFromUseCase)
            .execute(model, draft.id, { values: {}, status: "unpublished" });

        expect(created.isOk()).toBe(true);
        expect(revision.isOk()).toBe(true);
    });

    it("creates entries and revisions as published with force publish", async () => {
        const context = await createTestContext({ legacyPlugins: [countEngineCalls] });
        const model = await getAuthorModel(context);

        const created = expectOk(
            await context.container.resolve(CreateEntryUseCase).execute(model, {
                values: { name: "Imported" },
                status: "published",
                location: { folderId: "root" }
            })
        );
        const revision = expectOk(
            await context.container
                .resolve(CreateEntryRevisionFromUseCase)
                .execute(model, created.id, { values: {}, status: "published" })
        );

        expect(created.status).toBe("published");
        expect(revision.status).toBe("published");
        expect(engineCalls).not.toContain("GetActiveTargetReview");
    });

    it("ignores private models such as Website Builder pages", async () => {
        const context = await createTestContext({
            privateModel: true,
            withWorkflow: false,
            legacyPlugins: [countEngineCalls]
        });
        const entry = await createAuthorEntry(context, { name: "Ann" });

        const published = await publish(context, entry);

        expect(published.isOk()).toBe(true);
        expect(engineCalls).toEqual([]);
    });
});

interface UpdateParams {
    name: string;
    folderId?: string;
}

const update = async (context: CmsContext, revisionId: string, params: UpdateParams) => {
    const model = await getAuthorModel(context);
    return context.container.resolve(UpdateEntryUseCase).execute(model, revisionId, {
        values: { name: params.name },
        wbyAco_location: params.folderId ? { folderId: params.folderId } : undefined
    });
};

describe("CMS republish rule", () => {
    it("refuses to republish an unreviewed draft on a bound model", async () => {
        const context = await createTestContext(WITHOUT_FORCE_PUBLISH);
        const entry = await createAuthorEntry(context, { name: "Ann" });

        const blocked = await republish(context, entry);

        expect(blocked.isFail()).toBe(true);
        expect(blocked.error.code).toBe("Workflows/Review/PublishBlocked");
        expect(blocked.error.data).toEqual({
            model: "cms.author",
            targetRevisionId: entry.id,
            workflowId: "workflow-1",
            reviewState: null
        });
        expect((await readEntry(context, entry.id)).status).toBe("draft");
    });

    it("refuses to republish a draft whose review is in progress", async () => {
        const context = await createTestContext(WITHOUT_FORCE_PUBLISH);
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await requestEntryReview(context, entry);

        const blocked = await republish(context, entry);

        expect(blocked.error.code).toBe("Workflows/Review/PublishBlocked");
        expect(blocked.error.data).toMatchObject({ reviewState: "inProgress" });
    });

    it("republishes an approved revision that is not published", async () => {
        const context = await createTestContext();
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await approveEntryReview(context, await requestEntryReview(context, entry));

        const republished = await republish(context, entry);

        expect(republished.isOk()).toBe(true);
    });

    it("republishes an already published revision (refresh)", async () => {
        const context = await createTestContext();
        const model = await getAuthorModel(context);
        const created = expectOk(
            await context.container.resolve(CreateEntryUseCase).execute(model, {
                values: { name: "Imported" },
                status: "published",
                location: { folderId: "root" }
            })
        );

        const republished = await republish(context, created);

        expect(republished.isOk()).toBe(true);
    });

    it("republishes on a model without a workflow", async () => {
        const context = await createTestContext({ withWorkflow: false });
        const entry = await createAuthorEntry(context, { name: "Ann" });

        const republished = await republish(context, entry);

        expect(republished.isOk()).toBe(true);
    });
});

describe("CMS move rule", () => {
    it("blocks moving while a review is in progress and allows it after cancel", async () => {
        const context = await createTestContext();
        const entry = await createAuthorEntry(context, { name: "Ann", folderId: "folder-1" });
        const review = await requestEntryReview(context, entry);

        const blocked = await move(context, entry, "folder-2");
        const afterBlocked = await readFolderId(context, entry.id);
        await cancelEntryReview(context, review);
        const moved = await move(context, entry, "folder-2");

        expect(blocked.isFail()).toBe(true);
        expect(blocked.error.code).toBe("Workflows/Review/TargetLocked");
        expect(blocked.error.data).toMatchObject({ action: "move", reviewState: "inProgress" });
        expect(afterBlocked).toBe("folder-1");
        expect(moved.isOk()).toBe(true);
        expect(await readFolderId(context, entry.id)).toBe("folder-2");
    });

    it("does not exempt the move rule from the bypass", async () => {
        const context = await createTestContext();
        const entry = await createAuthorEntry(context, { name: "Ann", folderId: "folder-1" });
        await requestEntryReview(context, entry);
        const bypass = context.container.resolve(WorkflowBypassService);

        const blocked = await bypass.run(() => move(context, entry, "folder-2"));

        expect(blocked.isFail()).toBe(true);
        expect(blocked.error.code).toBe("Workflows/Review/TargetLocked");
        expect(blocked.error.data).toMatchObject({ action: "move", reviewState: "inProgress" });
        expect(await readFolderId(context, entry.id)).toBe("folder-1");
    });

    it("moves an entry of an unbound model without looking up reviews", async () => {
        const context = await createTestContext({
            withWorkflow: false,
            legacyPlugins: [failListTargetReviews]
        });
        const entry = await createAuthorEntry(context, { name: "Ann", folderId: "folder-1" });

        const moved = await move(context, entry, "folder-2");

        expect(moved.isOk()).toBe(true);
        expect(await readFolderId(context, entry.id)).toBe("folder-2");
    });

    it("moves a target whose review is approved", async () => {
        const context = await createTestContext();
        const entry = await createAuthorEntry(context, { name: "Ann", folderId: "folder-1" });
        await approveEntryReview(context, await requestEntryReview(context, entry));

        const moved = await move(context, entry, "folder-2");

        expect(moved.isOk()).toBe(true);
    });

    it("blocks a move while another revision of the entry is in review", async () => {
        const context = await createTestContext();
        const first = await createAuthorEntry(context, { name: "Ann", folderId: "folder-1" });
        const model = await getAuthorModel(context);
        const second = expectOk(
            await context.container
                .resolve(CreateEntryRevisionFromUseCase)
                .execute(model, first.id, { values: {} })
        );
        await requestEntryReview(context, second);

        const blocked = await move(context, first, "folder-2");

        expect(blocked.error.code).toBe("Workflows/Review/TargetLocked");
        expect(blocked.error.data).toMatchObject({
            action: "move",
            targetRevisionId: second.id
        });
    });

    it("blocks a move when the review lookup fails (fail closed)", async () => {
        const context = await createTestContext({ legacyPlugins: [failListTargetReviews] });
        const entry = await createAuthorEntry(context, { name: "Ann", folderId: "folder-1" });

        const blocked = await move(context, entry, "folder-2");

        expect(blocked.error.code).toBe("Workflows/Review/PersistenceError");
    });

    it("blocks a move when the binding lookup fails (fail closed, A38)", async () => {
        const context = await createTestContext({
            withWorkflow: false,
            legacyPlugins: [failGetBoundWorkflow]
        });
        const entry = await createAuthorEntry(context, { name: "Ann", folderId: "folder-1" });

        const blocked = await move(context, entry, "folder-2");

        expect(blocked.error.code).toBe("Workflows/Workflow/PersistenceError");
    });

    it("blocks a folder change through update while another revision is in review", async () => {
        const context = await createTestContext();
        const first = await createAuthorEntry(context, { name: "Ann", folderId: "folder-1" });
        const model = await getAuthorModel(context);
        const second = expectOk(
            await context.container
                .resolve(CreateEntryRevisionFromUseCase)
                .execute(model, first.id, { values: {} })
        );
        const review = await requestEntryReview(context, first);

        const blocked = await update(context, second.id, { name: "Moved", folderId: "folder-2" });
        const sameFolder = await update(context, second.id, {
            name: "Same folder",
            folderId: "folder-1"
        });
        const noFolder = await update(context, second.id, { name: "No folder" });

        expect(blocked.isFail()).toBe(true);
        expect(blocked.error.code).toBe("Workflows/Review/TargetLocked");
        expect(blocked.error.data).toEqual({
            reviewId: review.id,
            model: "cms.author",
            targetRevisionId: first.id,
            reviewState: "inProgress",
            action: "move"
        });
        expect(sameFolder.isOk()).toBe(true);
        expect(noFolder.isOk()).toBe(true);
        expect(await readFolderId(context, second.id)).toBe("folder-1");
    });

    it("changes the folder through update on a model without a workflow", async () => {
        const context = await createTestContext({ withWorkflow: false });
        const entry = await createAuthorEntry(context, { name: "Ann", folderId: "folder-1" });

        const updated = await update(context, entry.id, { name: "Moved", folderId: "folder-2" });

        expect(updated.isOk()).toBe(true);
    });
});
