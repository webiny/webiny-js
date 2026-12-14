import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { MoveEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/MoveEntry/index.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { CreateEntryRevisionFromUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntryRevisionFrom/index.js";
import { ReviewRepository } from "@webiny/workflows/api/domain/review/abstractions/ReviewRepository.js";
import { storeWorkflow } from "~tests/api/__workflows/workflow.js";
import { createAuthorEntry } from "~tests/api/__helpers/entries.js";
import { expectOk } from "~tests/api/__helpers/entries.js";
import { getAuthorModel } from "~tests/api/__helpers/entries.js";
import { approveEntryReview } from "~tests/api/__helpers/engine.js";
import { cancelEntryReview } from "~tests/api/__helpers/engine.js";
import { readEntry } from "~tests/api/__helpers/engine.js";
import { requestEntryReview } from "~tests/api/__helpers/engine.js";
import { createUserContext } from "~tests/api/__helpers/userContext.js";
import { createTestContext } from "~tests/api/__helpers/testContext.js";
import { REASSIGNER } from "~tests/api/__helpers/identities.js";
import { REVIEWER } from "~tests/api/__helpers/identities.js";
import { CMS_READER } from "~tests/api/__helpers/permissions.js";
import { WORKFLOWS_REASSIGN } from "~tests/api/__helpers/permissions.js";
import { folderLevels } from "~tests/api/__helpers/FakeFolderLevelPermissions.js";
import { captureLoggedErrors } from "~tests/api/__helpers/CapturingLogger.js";
import { loggedErrors } from "~tests/api/__helpers/CapturingLogger.js";
import { failSyncTargetFolder } from "~tests/api/__helpers/failSyncTargetFolder.js";
import { throwSyncTargetFolder } from "~tests/api/__helpers/throwSyncTargetFolder.js";
import { ListCmsEntryReviewsUseCase } from "~/api/features/wrappers/ListCmsEntryReviews/index.js";

const move = async (context: CmsContext, entry: CmsEntry, folderId: string) => {
    const model = await getAuthorModel(context);
    return context.container.resolve(MoveEntryUseCase).execute(model, entry.id, folderId);
};

/** A new draft revision; the approved one is locked against updates. */
const createRevision = async (context: CmsContext, entry: CmsEntry) => {
    const model = await getAuthorModel(context);
    return expectOk(
        await context.container
            .resolve(CreateEntryRevisionFromUseCase)
            .execute(model, entry.id, { values: {} })
    );
};

const updateFolder = async (context: CmsContext, revision: CmsEntry, folderId: string) => {
    const model = await getAuthorModel(context);
    return context.container.resolve(UpdateEntryUseCase).execute(model, revision.id, {
        values: { name: revision.values.name },
        wbyAco_location: { folderId }
    });
};

const readReviewFolder = async (context: CmsContext, reviewId: string) => {
    const review = expectOk(await context.container.resolve(ReviewRepository).get(reviewId));
    return review.targetContext.folder;
};

const listIds = async (context: CmsContext, input: ListCmsEntryReviewsUseCase.Input) => {
    const page = expectOk(
        await context.container.resolve(ListCmsEntryReviewsUseCase).execute(input)
    );
    return page.items.map(item => item.review.id);
};

/** The admin stores the workflow; "Ann" in "folder-1" has an approved review. */
const createApprovedScenario = async () => {
    const admin = await createUserContext();
    expectOk(await storeWorkflow(admin));
    const entry = await createAuthorEntry(admin, { name: "Ann", folderId: "folder-1" });
    const review = await approveEntryReview(admin, await requestEntryReview(admin, entry));
    return { admin, entry, review };
};

beforeEach(() => {
    loggedErrors.length = 0;
});

afterEach(() => {
    folderLevels.clear();
});

describe("CMS review folder sync", () => {
    it("writes the new folder into an approved review when the entry moves", async () => {
        const { admin, entry, review } = await createApprovedScenario();
        const before = expectOk(await admin.container.resolve(ReviewRepository).get(review.id));

        const moved = await move(admin, entry, "folder-2");

        expect(moved.isOk()).toBe(true);
        expect(await readReviewFolder(admin, review.id)).toEqual({
            id: "folder-2",
            type: "cms:author"
        });
        const after = expectOk(await admin.container.resolve(ReviewRepository).get(review.id));
        expect(after.state).toBe("approved");
        expect(after.lastChangedOn).toBe(before.lastChangedOn);
    });

    it("clears the folder when the entry moves to the root", async () => {
        const { admin, entry, review } = await createApprovedScenario();

        expect((await move(admin, entry, "root")).isOk()).toBe(true);

        expect(await readReviewFolder(admin, review.id)).toBeNull();
    });

    it("writes the new folder when an update changes the entry's folder", async () => {
        const { admin, entry, review } = await createApprovedScenario();
        const draft = await createRevision(admin, entry);

        const updated = await updateFolder(admin, draft, "folder-2");

        expect(updated.isOk()).toBe(true);
        expect((await readEntry(admin, draft.id)).location?.folderId).toBe("folder-2");
        expect(await readReviewFolder(admin, review.id)).toEqual({
            id: "folder-2",
            type: "cms:author"
        });
    });

    it("leaves a cancelled review's folder alone", async () => {
        const admin = await createUserContext();
        expectOk(await storeWorkflow(admin));
        const entry = await createAuthorEntry(admin, { name: "Ann", folderId: "folder-1" });
        const review = await cancelEntryReview(admin, await requestEntryReview(admin, entry));

        expect((await move(admin, entry, "folder-2")).isOk()).toBe(true);

        expect((await readReviewFolder(admin, review.id))?.id).toBe("folder-1");
    });

    it("hides the review from viewers who cannot read the entry's new folder", async () => {
        const { admin, entry, review } = await createApprovedScenario();
        folderLevels.set(
            "folder-2",
            new Map([
                [REASSIGNER.id, "no-access"],
                [REVIEWER.id, "no-access"]
            ])
        );
        const asReassigner = () => {
            return createUserContext({
                identity: REASSIGNER,
                permissions: [...CMS_READER, WORKFLOWS_REASSIGN]
            });
        };
        const asReviewer = () => {
            return createUserContext({ identity: REVIEWER, permissions: CMS_READER });
        };

        const allBefore = await listIds(await asReassigner(), { scope: "all" });
        const assignedBefore = await listIds(await asReviewer(), { scope: "assignedToMe" });
        expect((await move(admin, entry, "folder-2")).isOk()).toBe(true);
        const allAfter = await listIds(await asReassigner(), { scope: "all" });
        const assignedAfter = await listIds(await asReviewer(), { scope: "assignedToMe" });

        expect(allBefore).toEqual([review.id]);
        expect(assignedBefore).toEqual([review.id]);
        expect(allAfter).toEqual([]);
        expect(assignedAfter).toEqual([]);
    });

    it("keeps the move when the folder sync fails and logs it (R81)", async () => {
        const context = await createTestContext({
            legacyPlugins: [captureLoggedErrors, failSyncTargetFolder]
        });
        const entry = await createAuthorEntry(context, { name: "Ann", folderId: "folder-1" });
        await approveEntryReview(context, await requestEntryReview(context, entry));

        const moved = await move(context, entry, "folder-2");

        expect(moved.isOk()).toBe(true);
        expect((await readEntry(context, entry.id)).location?.folderId).toBe("folder-2");
        expect(loggedErrors).toEqual([
            {
                message: "Could not update the folder of the reviews of a moved entry.",
                fields: expect.objectContaining({ model: "cms.author", targetId: entry.entryId })
            }
        ]);
    });

    it("keeps the move and the update when the folder sync throws and logs it (R81)", async () => {
        const context = await createTestContext({
            legacyPlugins: [captureLoggedErrors, throwSyncTargetFolder]
        });
        const entry = await createAuthorEntry(context, { name: "Ann", folderId: "folder-1" });
        await approveEntryReview(context, await requestEntryReview(context, entry));

        const moved = await move(context, entry, "folder-2");
        const draft = await createRevision(context, entry);
        const updated = await updateFolder(context, draft, "folder-3");

        expect(moved.isOk()).toBe(true);
        expect(updated.isOk()).toBe(true);
        expect((await readEntry(context, draft.id)).location?.folderId).toBe("folder-3");
        expect(loggedErrors.map(logged => logged.message)).toEqual([
            "Could not update the folder of the reviews of a moved entry.",
            "Could not update the folder of the reviews of an updated entry."
        ]);
    });
});
