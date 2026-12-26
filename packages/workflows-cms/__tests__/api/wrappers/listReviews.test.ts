import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import { storeWorkflow } from "~tests/api/__workflows/workflow.js";
import { createAuthorEntry } from "~tests/api/__helpers/entries.js";
import { createModelEntry } from "~tests/api/__helpers/entries.js";
import { expectOk } from "~tests/api/__helpers/entries.js";
import { requestEntryReview } from "~tests/api/__helpers/engine.js";
import { startEntryReview } from "~tests/api/__helpers/engine.js";
import { createUserContext } from "~tests/api/__helpers/userContext.js";
import { type UserContextParams } from "~tests/api/__helpers/userContext.js";
import { NOBODY } from "~tests/api/__helpers/identities.js";
import { OTHER_REVIEWER } from "~tests/api/__helpers/identities.js";
import { READER } from "~tests/api/__helpers/identities.js";
import { REASSIGNER } from "~tests/api/__helpers/identities.js";
import { REQUESTER } from "~tests/api/__helpers/identities.js";
import { REVIEWER } from "~tests/api/__helpers/identities.js";
import { WRITER } from "~tests/api/__helpers/identities.js";
import { CMS_ENTRY_READER_WITHOUT_MODEL } from "~tests/api/__helpers/permissions.js";
import { CMS_OWN_WRITER } from "~tests/api/__helpers/permissions.js";
import { CMS_READER } from "~tests/api/__helpers/permissions.js";
import { CMS_READER_WITHOUT_GROUP_READ } from "~tests/api/__helpers/permissions.js";
import { CMS_WRITER } from "~tests/api/__helpers/permissions.js";
import { WORKFLOWS_REASSIGN } from "~tests/api/__helpers/permissions.js";
import { folderLevels } from "~tests/api/__helpers/FakeFolderLevelPermissions.js";
import { folderPermissionLists } from "~tests/api/__helpers/FakeFolderLevelPermissions.js";
import { createWbReview } from "~tests/api/__helpers/wbReview.js";
import { countEngineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { engineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { scriptTargetReads } from "~tests/api/__helpers/ScriptedTargetReads.js";
import { targetReads } from "~tests/api/__helpers/ScriptedTargetReads.js";
import { cmsEntryReads } from "~tests/api/__helpers/CountingCmsEntryReads.js";
import { countCmsEntryReads } from "~tests/api/__helpers/CountingCmsEntryReads.js";
import { resetCmsEntryReads } from "~tests/api/__helpers/CountingCmsEntryReads.js";
import { throwOnWorkflowsPermissions } from "~tests/api/__helpers/ThrowingWorkflowsPermissions.js";
import { throwOnListModels } from "~tests/api/__helpers/ThrowingListModels.js";
import { failListModels } from "~tests/api/__helpers/FailingListModels.js";
import { createExtraModelPlugins } from "~tests/api/__cms/extraModels.js";
import { seedFailedStep } from "~tests/api/__helpers/seeds.js";
import { seedReviewOnTarget } from "~tests/api/__helpers/seeds.js";
import { ListCmsEntryReviewsUseCase } from "~/api/features/wrappers/ListCmsEntryReviews/index.js";
import { ReviewRepository } from "@webiny/workflows/api/domain/review/abstractions/ReviewRepository.js";
import type { ReviewData } from "@webiny/workflows/api/domain/review/types.js";

const createScenario = async () => {
    const admin = await createUserContext();
    expectOk(await storeWorkflow(admin));
    const entry = await createAuthorEntry(admin, { name: "Ann" });
    const lockedEntry = await createAuthorEntry(admin, {
        name: "Locked",
        folderId: "folder-locked"
    });
    const review = await requestEntryReview(admin, entry);
    const lockedReview = await requestEntryReview(admin, lockedEntry);
    return { admin, entry, lockedEntry, review, lockedReview };
};

const createCountingContext = (params: UserContextParams) => {
    return createUserContext({
        ...params,
        legacyPlugins: [
            countEngineCalls,
            scriptTargetReads,
            countCmsEntryReads,
            ...(params.legacyPlugins ?? [])
        ]
    });
};

const list = (context: CmsContext, input: ListCmsEntryReviewsUseCase.Input) => {
    return context.container.resolve(ListCmsEntryReviewsUseCase).execute(input);
};

describe("CMS review list wrapper", () => {
    beforeEach(() => {
        engineCalls.length = 0;
        targetReads.length = 0;
        resetCmsEntryReads();
    });

    afterEach(() => {
        folderLevels.clear();
        folderPermissionLists.count = 0;
    });

    it("lists the pool with the viewer's flags per row", async () => {
        const { review, lockedReview } = await createScenario();
        const reviewer = await createUserContext({ identity: REVIEWER, permissions: CMS_READER });

        const page = expectOk(await list(reviewer, { scope: "pool" }));

        expect(page.items.map(item => item.review.id).sort()).toEqual(
            [review.id, lockedReview.id].sort()
        );
        expect(page.items[0].flags).toEqual({
            canStart: true,
            canTakeOver: false,
            canApprove: false,
            canReject: false,
            canCancel: false,
            canReassign: false,
            canRestart: false
        });
        expect(page.meta).toEqual({ cursor: null, hasMoreItems: false });
    });

    it("does not list a review of an entry in a folder the viewer cannot read", async () => {
        const { review } = await createScenario();
        folderLevels.set("folder-locked", new Map([[REVIEWER.id, "no-access"]]));
        const reviewer = await createUserContext({ identity: REVIEWER, permissions: CMS_READER });

        const page = expectOk(await list(reviewer, { scope: "pool" }));

        expect(page.items.map(item => item.review.id)).toEqual([review.id]);
        expect(page.items.map(item => item.review.title)).toEqual(["Ann"]);
    });

    it("lists the reviews assigned to me and the team's reviews in review", async () => {
        const { admin, review } = await createScenario();
        await startEntryReview(admin, review, REVIEWER);
        const reviewer = await createUserContext({ identity: REVIEWER, permissions: CMS_READER });
        const otherReviewer = await createUserContext({
            identity: OTHER_REVIEWER,
            permissions: CMS_READER
        });

        const assigned = expectOk(await list(reviewer, { scope: "assignedToMe" }));
        const teamInReview = expectOk(await list(otherReviewer, { scope: "teamInReview" }));
        const ownTeamInReview = expectOk(await list(reviewer, { scope: "teamInReview" }));

        expect(assigned.items.map(item => item.review.id)).toEqual([review.id]);
        expect(assigned.items[0].flags.canApprove).toBe(true);
        expect(teamInReview.items.map(item => item.review.id)).toEqual([review.id]);
        expect(teamInReview.items[0].flags.canApprove).toBe(false);
        expect(ownTeamInReview.items).toEqual([]);
    });

    it("lists only the requests of the viewer", async () => {
        const { admin, review, lockedReview } = await createScenario();
        const otherEntry = await createAuthorEntry(admin, { name: "Other" });
        await requestEntryReview(admin, otherEntry, OTHER_REVIEWER);
        const requester = await createUserContext({
            identity: REQUESTER,
            permissions: CMS_WRITER
        });

        const page = expectOk(await list(requester, { scope: "myRequests" }));

        expect(page.items.map(item => item.review.id).sort()).toEqual(
            [review.id, lockedReview.id].sort()
        );
        expect(page.items.every(item => item.flags.canCancel)).toBe(true);
    });

    it("does not list the reviews of another app", async () => {
        const { review, lockedReview } = await createScenario();
        await createWbReview();
        const requester = await createUserContext({
            identity: REQUESTER,
            permissions: CMS_WRITER
        });

        const page = expectOk(await list(requester, { scope: "myRequests" }));

        expect(page.items.map(item => item.review.model)).toEqual(["cms.author", "cms.author"]);
        expect(page.items.map(item => item.review.id).sort()).toEqual(
            [review.id, lockedReview.id].sort()
        );
    });

    it("lists only the given model and returns an empty page for a model it cannot list", async () => {
        const { review, lockedReview } = await createScenario();
        const requester = await createCountingContext({
            identity: REQUESTER,
            permissions: CMS_WRITER
        });

        const author = expectOk(
            await list(requester, { scope: "myRequests", where: { modelId: "author" } })
        );
        engineCalls.length = 0;
        const unknown = expectOk(
            await list(requester, { scope: "myRequests", where: { modelId: "book" } })
        );

        expect(author.items.map(item => item.review.id).sort()).toEqual(
            [review.id, lockedReview.id].sort()
        );
        expect(unknown).toEqual({ items: [], meta: { cursor: null, hasMoreItems: false } });
        expect(engineCalls).not.toContain("ListReviews");
    });

    it("filters by title", async () => {
        const { lockedReview } = await createScenario();
        const requester = await createUserContext({
            identity: REQUESTER,
            permissions: CMS_WRITER
        });

        const page = expectOk(
            await list(requester, { scope: "myRequests", where: { titleContains: "Lock" } })
        );

        expect(page.items.map(item => item.review.id)).toEqual([lockedReview.id]);
    });

    it("lists in all only the reviews that involve a viewer without reassign", async () => {
        const { review, lockedReview } = await createScenario();
        const reviewer = await createUserContext({ identity: REVIEWER, permissions: CMS_READER });
        const requester = await createUserContext({
            identity: REQUESTER,
            permissions: CMS_READER
        });
        const reader = await createUserContext({ identity: READER, permissions: CMS_READER });
        const both = [review.id, lockedReview.id].sort();
        const listAll = async (context: CmsContext) => {
            const page = expectOk(await list(context, { scope: "all" }));
            return page.items.map(item => item.review.id).sort();
        };

        expect(await listAll(reviewer)).toEqual(both);
        expect(await listAll(requester)).toEqual(both);
        expect(await listAll(reader)).toEqual([]);
    });

    it("lists failed AI and automation steps for a viewer with reassign", async () => {
        const { admin, review } = await createScenario();
        await seedFailedStep(admin, review);
        const reassigner = await createUserContext({
            identity: REASSIGNER,
            permissions: [...CMS_READER, WORKFLOWS_REASSIGN]
        });

        const page = expectOk(await list(reassigner, { scope: "all", where: { state: "failed" } }));

        expect(page.items.map(item => item.review.id)).toEqual([review.id]);
        expect(page.items[0].review.currentStepType).toBe("ai");
    });

    it("pages with the cursor without losing or repeating a review", async () => {
        const { review, lockedReview } = await createScenario();
        const requester = await createUserContext({
            identity: REQUESTER,
            permissions: CMS_WRITER
        });

        const first = expectOk(await list(requester, { scope: "myRequests", limit: 1 }));
        const second = expectOk(
            await list(requester, { scope: "myRequests", limit: 1, after: first.meta.cursor })
        );

        expect(first.items).toHaveLength(1);
        expect(first.meta.hasMoreItems).toBe(true);
        expect(first.meta.cursor).toEqual(expect.any(String));
        expect(second.items).toHaveLength(1);
        expect([...first.items, ...second.items].map(item => item.review.id).sort()).toEqual(
            [review.id, lockedReview.id].sort()
        );
    });

    it("returns an empty page for a viewer who can read no model, before the engine", async () => {
        await createScenario();
        const nobody = await createCountingContext({ identity: NOBODY, permissions: [] });

        const page = expectOk(await list(nobody, { scope: "pool" }));

        expect(page).toEqual({ items: [], meta: { cursor: null, hasMoreItems: false } });
        expect(engineCalls).not.toContain("ListReviews");
    });

    it("fails with a persistence error when the viewer's permissions fail to load", async () => {
        await createScenario();
        const reviewer = await createCountingContext({
            identity: REVIEWER,
            permissions: CMS_READER,
            legacyPlugins: [throwOnWorkflowsPermissions]
        });

        const result = await list(reviewer, { scope: "pool" });

        expect(result.error.code).toBe("Workflows/Review/PersistenceError");
        expect(engineCalls).not.toContain("ListReviews");
    });

    it("refuses an anonymous identity, before the engine", async () => {
        await createScenario();
        const anonymous = await createCountingContext({ identity: null, permissions: [] });

        const result = await list(anonymous, { scope: "pool" });

        expect(result.error.code).toBe("Security/Identity/NotAuthenticated");
        expect(engineCalls).toEqual([]);
    });

    it("fails with a persistence error when the model list throws", async () => {
        await createScenario();
        const reviewer = await createCountingContext({
            identity: REVIEWER,
            permissions: CMS_READER,
            legacyPlugins: [throwOnListModels]
        });

        const result = await list(reviewer, { scope: "pool" });

        expect(result.error.code).toBe("Workflows/Review/PersistenceError");
        expect(engineCalls).not.toContain("ListReviews");
    });

    it("treats an empty model id as a model that matches nothing, before the engine", async () => {
        await createScenario();
        const requester = await createCountingContext({
            identity: REQUESTER,
            permissions: CMS_WRITER
        });
        engineCalls.length = 0;

        const page = expectOk(
            await list(requester, { scope: "myRequests", where: { modelId: "" } })
        );

        expect(page).toEqual({ items: [], meta: { cursor: null, hasMoreItems: false } });
        expect(engineCalls).not.toContain("ListReviews");
    });

    it("does not list a review of a model that cannot be bound, even when asked for it", async () => {
        const { review, lockedReview } = await createScenario();
        const admin = await createUserContext({ legacyPlugins: createExtraModelPlugins() });
        const unpublishable = await createModelEntry(admin, "siteSetting", { name: "Footer" });
        await seedReviewOnTarget(admin, review, {
            id: "review-site-setting",
            model: "cms.siteSetting",
            targetId: unpublishable.entryId,
            targetRevisionId: unpublishable.id
        });
        const requester = await createCountingContext({
            identity: REQUESTER,
            permissions: CMS_WRITER,
            legacyPlugins: createExtraModelPlugins()
        });
        engineCalls.length = 0;

        const all = expectOk(await list(requester, { scope: "myRequests" }));
        const asked = expectOk(
            await list(requester, { scope: "myRequests", where: { modelId: "siteSetting" } })
        );

        expect(all.items.map(item => item.review.id).sort()).toEqual(
            [review.id, lockedReview.id].sort()
        );
        expect(asked).toEqual({ items: [], meta: { cursor: null, hasMoreItems: false } });
    });

    it("lists only the reviews of the viewer's own entries with an own-only permission", async () => {
        const { admin } = await createScenario();
        const ownWriter = await createUserContext({
            identity: WRITER,
            permissions: CMS_OWN_WRITER
        });
        const ownEntry = await createAuthorEntry(ownWriter, { name: "Own" });
        const ownReview = await requestEntryReview(admin, ownEntry, WRITER);
        const othersReview = await requestEntryReview(
            admin,
            await createAuthorEntry(admin, { name: "Others" }),
            WRITER
        );
        const writer = await createUserContext({ identity: WRITER, permissions: CMS_WRITER });

        const ownOnly = expectOk(await list(ownWriter, { scope: "myRequests" }));
        const all = expectOk(await list(writer, { scope: "myRequests" }));

        expect(ownOnly.items.map(item => item.review.id)).toEqual([ownReview.id]);
        expect(all.items.map(item => item.review.id).sort()).toEqual(
            [ownReview.id, othersReview.id].sort()
        );
    });

    it("does not list an approved review of another model from a denied folder", async () => {
        const { admin, review } = await createScenario();
        const extraAdmin = await createUserContext({ legacyPlugins: createExtraModelPlugins() });
        const book = await createModelEntry(extraAdmin, "book", {
            name: "Locked book",
            folderId: "folder-locked"
        });
        const repository = admin.container.resolve(ReviewRepository);
        const finished: ReviewData = {
            ...review,
            id: "review-book-approved",
            model: "cms.book",
            targetId: book.entryId,
            targetRevisionId: book.id,
            state: "approved",
            currentStepState: "approved",
            targetContext: {
                ...review.targetContext,
                modelId: "book",
                folder: { id: "folder-locked", type: "cms:book" }
            }
        };
        expectOk(await repository.create(finished));
        expectOk(
            await repository.create({
                ...finished,
                id: "review-book-cancelled",
                isActive: false,
                state: "cancelled",
                currentStepState: null
            })
        );
        const asRequester = () => {
            return createUserContext({
                identity: REQUESTER,
                permissions: CMS_WRITER,
                legacyPlugins: createExtraModelPlugins()
            });
        };

        const readable = expectOk(
            await list(await asRequester(), { scope: "myRequests", where: { modelId: "book" } })
        );
        folderLevels.set("folder-locked", new Map([[REQUESTER.id, "no-access"]]));
        const denied = expectOk(
            await list(await asRequester(), { scope: "myRequests", where: { modelId: "book" } })
        );

        expect(readable.items.map(item => item.review.id)).toEqual([finished.id]);
        expect(denied.items).toEqual([]);
    });

    it("returns an empty page without listing for a viewer without group or model read", async () => {
        await createScenario();
        const withoutGroupRead = await createCountingContext({
            identity: REVIEWER,
            permissions: CMS_READER_WITHOUT_GROUP_READ
        });
        const withoutModelRead = await createCountingContext({
            identity: REVIEWER,
            permissions: CMS_ENTRY_READER_WITHOUT_MODEL
        });

        const noGroup = expectOk(await list(withoutGroupRead, { scope: "pool" }));
        const noModel = expectOk(await list(withoutModelRead, { scope: "pool" }));

        expect(noGroup).toEqual({ items: [], meta: { cursor: null, hasMoreItems: false } });
        expect(noModel).toEqual({ items: [], meta: { cursor: null, hasMoreItems: false } });
        expect(engineCalls).not.toContain("ListReviews");
    });

    it("lists with a fixed number of storage reads and no target read, whatever the number of rows", async () => {
        const { admin } = await createScenario();
        folderLevels.set("folder-locked", new Map([[REVIEWER.id, "no-access"]]));
        const reviewer = await createCountingContext({
            identity: REVIEWER,
            permissions: CMS_READER,
            legacyPlugins: createExtraModelPlugins()
        });

        resetCmsEntryReads();
        folderPermissionLists.count = 0;
        const few = expectOk(await list(reviewer, { scope: "pool" }));
        const fewReads = { ...cmsEntryReads };
        const fewFolderLists = folderPermissionLists.count;
        for (const name of ["Bea", "Cid", "Dot", "Eve", "Fay", "Gus"]) {
            const entry = await createAuthorEntry(admin, { name });
            await requestEntryReview(admin, entry);
        }
        const more = await createCountingContext({
            identity: REVIEWER,
            permissions: CMS_READER,
            legacyPlugins: createExtraModelPlugins()
        });
        resetCmsEntryReads();
        folderPermissionLists.count = 0;
        const many = expectOk(await list(more, { scope: "pool" }));

        expect(few.items).toHaveLength(1);
        expect(many.items).toHaveLength(7);
        expect(cmsEntryReads).toEqual(fewReads);
        expect(cmsEntryReads.getRevisionById).toBe(0);
        expect(cmsEntryReads.getEntryById).toBe(0);
        expect(cmsEntryReads.getEntriesByIds).toBe(1);
        expect(cmsEntryReads.getUniqueFieldValues).toBe(1);
        expect(fewFolderLists).toBe(1);
        expect(folderPermissionLists.count).toBe(fewFolderLists);
        expect(targetReads).toEqual([]);
    });

    it("lists a failed automation step for a viewer with reassign", async () => {
        const { admin, review } = await createScenario();
        await seedFailedStep(admin, review, "automation");
        const reassigner = await createUserContext({
            identity: REASSIGNER,
            permissions: [...CMS_READER, WORKFLOWS_REASSIGN]
        });

        const page = expectOk(await list(reassigner, { scope: "all", where: { state: "failed" } }));

        expect(page.items.map(item => item.review.id)).toEqual([review.id]);
        expect(page.items[0].review.currentStepType).toBe("automation");
    });

    it("fails with a persistence error when the model list fails", async () => {
        await createScenario();
        const reviewer = await createCountingContext({
            identity: REVIEWER,
            permissions: CMS_READER,
            legacyPlugins: [failListModels]
        });

        const result = await list(reviewer, { scope: "pool" });

        expect(result.error.code).toBe("Workflows/Review/PersistenceError");
        expect(engineCalls).not.toContain("ListReviews");
    });
});
