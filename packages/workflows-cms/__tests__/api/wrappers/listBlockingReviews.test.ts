import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import type { ReviewData } from "@webiny/workflows/api/domain/review/types.js";
import { CreateEntryRevisionFromUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntryRevisionFrom/index.js";
import { storeWorkflow } from "~tests/api/__workflows/workflow.js";
import { AUTHOR_NAMESPACE } from "~tests/api/__helpers/entries.js";
import { createAuthorEntry } from "~tests/api/__helpers/entries.js";
import { expectOk } from "~tests/api/__helpers/entries.js";
import { getAuthorModel } from "~tests/api/__helpers/entries.js";
import { approveEntryReview } from "~tests/api/__helpers/engine.js";
import { cancelEntryReview } from "~tests/api/__helpers/engine.js";
import { rejectEntryReview } from "~tests/api/__helpers/engine.js";
import { requestEntryReview } from "~tests/api/__helpers/engine.js";
import { createUserContext } from "~tests/api/__helpers/userContext.js";
import { type UserContextParams } from "~tests/api/__helpers/userContext.js";
import { READER } from "~tests/api/__helpers/identities.js";
import { WRITER } from "~tests/api/__helpers/identities.js";
import { CMS_ENTRY_READER_WITHOUT_MODEL } from "~tests/api/__helpers/permissions.js";
import { CMS_OWN_WRITER } from "~tests/api/__helpers/permissions.js";
import { CMS_READER } from "~tests/api/__helpers/permissions.js";
import { CMS_READER_WITHOUT_GROUP_READ } from "~tests/api/__helpers/permissions.js";
import { folderLevels } from "~tests/api/__helpers/FakeFolderLevelPermissions.js";
import { folderPermissionLists } from "~tests/api/__helpers/FakeFolderLevelPermissions.js";
import { countEngineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { engineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { throwingAccessChecks } from "~tests/api/__helpers/ThrowingCmsEntryAccess.js";
import { throwOnAccessChecks } from "~tests/api/__helpers/ThrowingCmsEntryAccess.js";
import { failListReviewsByTargets } from "~tests/api/__helpers/FailingListReviewsByTargets.js";
import { failGetBoundWorkflow } from "~tests/api/__helpers/FailingGetBoundWorkflow.js";
import { failGetLatestEntries } from "~tests/api/__helpers/FailingGetLatestEntries.js";
import { latestEntryReads } from "~tests/api/__helpers/RecordingGetLatestEntries.js";
import { recordLatestEntryReads } from "~tests/api/__helpers/RecordingGetLatestEntries.js";
import { cmsEntryReads } from "~tests/api/__helpers/CountingCmsEntryReads.js";
import { countCmsEntryReads } from "~tests/api/__helpers/CountingCmsEntryReads.js";
import { resetCmsEntryReads } from "~tests/api/__helpers/CountingCmsEntryReads.js";
import { modelReads } from "~tests/api/__helpers/RecordingGetModel.js";
import { recordModelReads } from "~tests/api/__helpers/RecordingGetModel.js";
import { groupReads } from "~tests/api/__helpers/RecordingGetGroup.js";
import { recordGroupReads } from "~tests/api/__helpers/RecordingGetGroup.js";
import { seedReviewOnTarget } from "~tests/api/__helpers/seeds.js";
import { createExtraModelPlugins } from "~tests/api/__cms/extraModels.js";
import { BLOCKING_REVIEWS_MAX_IDS } from "~/api/features/wrappers/ListCmsEntryBlockingReviews/index.js";
import { ListCmsEntryBlockingReviewsUseCase } from "~/api/features/wrappers/ListCmsEntryBlockingReviews/index.js";
import type { WorkflowBlockingReview } from "@webiny/workflows/shared/workflow/WorkflowBlockingReview.js";

const CMS_MODEL_READER_WITHOUT_ENTRIES: SecurityPermission[] = [
    { name: "cms.contentModelGroup", rwd: "r" },
    { name: "cms.contentModel", rwd: "r" }
];

const createScenario = async () => {
    const admin = await createUserContext();
    expectOk(await storeWorkflow(admin));
    const ann = await createAuthorEntry(admin, { name: "Ann" });
    const bob = await createAuthorEntry(admin, { name: "Bob" });
    const annReview = await requestEntryReview(admin, ann);
    const bobReview = await requestEntryReview(admin, bob);
    return { admin, ann, bob, annReview, bobReview };
};

const createViewer = (params: UserContextParams = {}) => {
    return createUserContext({
        identity: READER,
        permissions: CMS_READER,
        ...params,
        legacyPlugins: [
            countEngineCalls,
            recordLatestEntryReads,
            recordModelReads,
            recordGroupReads,
            throwOnAccessChecks,
            ...(params.legacyPlugins ?? [])
        ]
    });
};

const listBlocking = (context: CmsContext, input: ListCmsEntryBlockingReviewsUseCase.Input) => {
    return context.container.resolve(ListCmsEntryBlockingReviewsUseCase).execute(input);
};

const toExpectedRow = (
    review: ReviewData,
    entry: CmsEntry,
    title: string
): WorkflowBlockingReview => {
    return {
        reviewId: review.id,
        model: AUTHOR_NAMESPACE,
        targetId: entry.entryId,
        targetRevisionId: entry.id,
        title,
        stepPosition: 1,
        stepCount: 1,
        stepName: "Step 1"
    };
};

const createFillerIds = (count: number): string[] => {
    return Array.from({ length: count }, (_, index) => `filler-${index}`);
};

describe("CMS blocking reviews wrapper", () => {
    beforeEach(() => {
        engineCalls.length = 0;
        latestEntryReads.length = 0;
        modelReads.length = 0;
        groupReads.length = 0;
        resetCmsEntryReads();
        folderPermissionLists.count = 0;
    });

    afterEach(() => {
        folderLevels.clear();
        throwingAccessChecks.clear();
    });

    it("lists the reviews in progress of the entries, in the order of the ids, for a viewer without a workflows permission", async () => {
        const { ann, bob, annReview, bobReview } = await createScenario();
        const viewer = await createViewer();

        const reviews = expectOk(
            await listBlocking(viewer, {
                modelId: "author",
                entryIds: [bob.entryId, ann.entryId]
            })
        );

        expect(reviews).toEqual([
            toExpectedRow(bobReview, bob, "Bob"),
            toExpectedRow(annReview, ann, "Ann")
        ]);
    });

    it("lists the reviews of every revision of an entry", async () => {
        const { admin, ann, annReview } = await createScenario();
        const model = await getAuthorModel(admin);
        const second = expectOk(
            await admin.container
                .resolve(CreateEntryRevisionFromUseCase)
                .execute(model, ann.id, { values: {} })
        );
        const secondReview = await requestEntryReview(admin, second);
        const viewer = await createViewer();

        const reviews = expectOk(
            await listBlocking(viewer, { modelId: "author", entryIds: [ann.entryId] })
        );

        expect(reviews.map(review => review.reviewId).sort()).toEqual(
            [annReview.id, secondReview.id].sort()
        );
        expect(reviews.map(review => review.targetRevisionId).sort()).toEqual(
            [ann.id, second.id].sort()
        );
    });

    it("leaves out reviews that are approved or cancelled", async () => {
        const admin = await createUserContext();
        expectOk(await storeWorkflow(admin));
        const ann = await createAuthorEntry(admin, { name: "Ann" });
        const bob = await createAuthorEntry(admin, { name: "Bob" });
        const cara = await createAuthorEntry(admin, { name: "Cara" });
        await approveEntryReview(admin, await requestEntryReview(admin, ann));
        await cancelEntryReview(admin, await requestEntryReview(admin, bob));
        const caraReview = await requestEntryReview(admin, cara);
        const viewer = await createViewer();

        const reviews = expectOk(
            await listBlocking(viewer, {
                modelId: "author",
                entryIds: [ann.entryId, bob.entryId, cara.entryId]
            })
        );

        expect(reviews).toEqual([toExpectedRow(caraReview, cara, "Cara")]);
    });

    it("leaves out a rejected review", async () => {
        const admin = await createUserContext();
        expectOk(await storeWorkflow(admin));
        const ann = await createAuthorEntry(admin, { name: "Ann" });
        const bob = await createAuthorEntry(admin, { name: "Bob" });
        await rejectEntryReview(admin, await requestEntryReview(admin, ann));
        const bobReview = await requestEntryReview(admin, bob);
        const viewer = await createViewer();

        const reviews = expectOk(
            await listBlocking(viewer, {
                modelId: "author",
                entryIds: [ann.entryId, bob.entryId]
            })
        );

        expect(reviews).toEqual([toExpectedRow(bobReview, bob, "Bob")]);
    });

    it("reads the model and its group once, however many batches run", async () => {
        const { ann, annReview } = await createScenario();
        const viewer = await createViewer();

        const reviews = expectOk(
            await listBlocking(viewer, {
                modelId: "author",
                entryIds: [...createFillerIds(25), ann.entryId]
            })
        );

        expect(reviews).toEqual([toExpectedRow(annReview, ann, "Ann")]);
        expect(modelReads.filter(modelId => modelId === "author")).toHaveLength(1);
        expect(groupReads).toHaveLength(1);
    });

    it("looks a repeated id up once", async () => {
        const { ann, annReview } = await createScenario();
        const viewer = await createViewer();

        const reviews = expectOk(
            await listBlocking(viewer, {
                modelId: "author",
                entryIds: [ann.entryId, ann.entryId, ann.entryId]
            })
        );

        expect(reviews).toEqual([toExpectedRow(annReview, ann, "Ann")]);
        expect(engineCalls.filter(call => call === "ListReviewsByTargets")).toHaveLength(1);
    });

    it("reads the latest entries once per batch, only for the ids that have a review", async () => {
        const { admin, ann, bob } = await createScenario();
        const idle = await createAuthorEntry(admin, { name: "Idle" });
        const viewer = await createViewer();

        expectOk(
            await listBlocking(viewer, {
                modelId: "author",
                entryIds: [ann.entryId, idle.entryId, bob.entryId]
            })
        );

        expect(latestEntryReads).toEqual([[ann.entryId, bob.entryId]]);
    });

    it("reads nothing about entries when no id has a review", async () => {
        await createScenario();
        const viewer = await createViewer();

        const reviews = expectOk(
            await listBlocking(viewer, { modelId: "author", entryIds: createFillerIds(3) })
        );

        expect(reviews).toEqual([]);
        expect(latestEntryReads).toEqual([]);
    });

    it("reads the reviews of any number of entries with a fixed number of queries", async () => {
        const { admin, ann, annReview, bob, bobReview } = await createScenario();
        const cid = await createAuthorEntry(admin, { name: "Cid", folderId: "folder-1" });
        const cidReview = await requestEntryReview(admin, cid);
        const viewer = await createViewer({ legacyPlugins: [countCmsEntryReads] });

        const few = expectOk(
            await listBlocking(viewer, {
                modelId: "author",
                entryIds: [ann.entryId, bob.entryId, cid.entryId]
            })
        );
        const fewReads = { ...cmsEntryReads };
        const fewFolderLists = folderPermissionLists.count;
        resetCmsEntryReads();
        folderPermissionLists.count = 0;
        engineCalls.length = 0;
        const many = expectOk(
            await listBlocking(viewer, {
                modelId: "author",
                entryIds: [...createFillerIds(35), ann.entryId, bob.entryId, cid.entryId]
            })
        );

        const expected = [
            toExpectedRow(annReview, ann, "Ann"),
            toExpectedRow(bobReview, bob, "Bob"),
            toExpectedRow(cidReview, cid, "Cid")
        ];
        expect(few).toEqual(expected);
        expect(many).toEqual(expected);
        expect(engineCalls.filter(call => call === "ListReviewsByTargets")).toHaveLength(1);
        expect(fewReads.listLatestEntries).toBe(2);
        expect(cmsEntryReads).toEqual({ ...fewReads, listLatestEntries: 1 });
        expect(cmsEntryReads.getEntriesByIds).toBe(1);
        expect(cmsEntryReads.getRevisionById).toBe(0);
        expect(cmsEntryReads.getEntryById).toBe(0);
        expect(fewFolderLists).toBe(1);
        expect(folderPermissionLists.count).toBe(0);
    });

    it("accepts 200 ids", { timeout: 60000 }, async () => {
        const { ann, annReview } = await createScenario();
        const viewer = await createViewer();
        const entryIds = [ann.entryId, ...createFillerIds(BLOCKING_REVIEWS_MAX_IDS - 1)];

        const reviews = expectOk(await listBlocking(viewer, { modelId: "author", entryIds }));

        expect(entryIds).toHaveLength(200);
        expect(reviews).toEqual([toExpectedRow(annReview, ann, "Ann")]);
    });

    it("refuses 201 ids with a validation error before it reads anything", async () => {
        const { ann } = await createScenario();
        const viewer = await createViewer();
        const entryIds = [ann.entryId, ...createFillerIds(BLOCKING_REVIEWS_MAX_IDS)];

        const result = await listBlocking(viewer, { modelId: "author", entryIds });

        expect(entryIds).toHaveLength(201);
        expect(result.error.code).toBe("Workflows/Review/ValidationError");
        expect(result.error.message).toBe("At most 200 entries can be checked at once.");
        expect(engineCalls).toEqual([]);
        expect(latestEntryReads).toEqual([]);
    });

    it("returns an empty list for no ids without reading anything", async () => {
        await createScenario();
        const viewer = await createViewer();

        const reviews = expectOk(await listBlocking(viewer, { modelId: "author", entryIds: [] }));

        expect(reviews).toEqual([]);
        expect(engineCalls).toEqual([]);
        expect(latestEntryReads).toEqual([]);
    });

    it("returns an empty list for a model with no bound workflow, without looking up reviews", async () => {
        await createScenario();
        const viewer = await createViewer({ legacyPlugins: createExtraModelPlugins() });

        const reviews = expectOk(
            await listBlocking(viewer, { modelId: "book", entryIds: ["book-entry-1"] })
        );

        expect(reviews).toEqual([]);
        expect(engineCalls).toEqual(["GetBoundWorkflow"]);
        expect(engineCalls).not.toContain("ListReviewsByTargets");
        expect(latestEntryReads).toEqual([]);
    });

    it("returns an empty list for a private model and for a model that does not exist", async () => {
        await createScenario();
        const viewer = await createViewer({ legacyPlugins: createExtraModelPlugins() });

        const privateModel = expectOk(
            await listBlocking(viewer, { modelId: "secretNote", entryIds: ["note-1"] })
        );
        const missingModel = expectOk(
            await listBlocking(viewer, { modelId: "no-such-model", entryIds: ["entry-1"] })
        );

        expect(privateModel).toEqual([]);
        expect(missingModel).toEqual([]);
        expect(engineCalls).toEqual([]);
    });

    it("returns an empty list for a viewer who cannot read the model", async () => {
        const { ann } = await createScenario();
        const viewer = await createViewer({
            identity: WRITER,
            permissions: CMS_ENTRY_READER_WITHOUT_MODEL
        });

        const reviews = expectOk(
            await listBlocking(viewer, { modelId: "author", entryIds: [ann.entryId] })
        );

        expect(reviews).toEqual([]);
        expect(engineCalls).toEqual([]);
    });

    it("returns an empty list for a viewer who cannot read the model's group", async () => {
        const { ann } = await createScenario();
        const viewer = await createViewer({
            identity: WRITER,
            permissions: CMS_READER_WITHOUT_GROUP_READ
        });

        const reviews = expectOk(
            await listBlocking(viewer, { modelId: "author", entryIds: [ann.entryId] })
        );

        expect(reviews).toEqual([]);
    });

    it("returns an empty list for a viewer with no entry permission", async () => {
        const { ann } = await createScenario();
        const viewer = await createViewer({
            identity: WRITER,
            permissions: CMS_MODEL_READER_WITHOUT_ENTRIES
        });

        const reviews = expectOk(
            await listBlocking(viewer, { modelId: "author", entryIds: [ann.entryId] })
        );

        expect(reviews).toEqual([]);
    });

    it("leaves out an entry in a folder the viewer cannot read", async () => {
        const { admin, ann, annReview } = await createScenario();
        const locked = await createAuthorEntry(admin, {
            name: "Locked",
            folderId: "folder-locked"
        });
        await requestEntryReview(admin, locked);
        folderLevels.set("folder-locked", new Map([[READER.id, "no-access"]]));
        const viewer = await createViewer();

        const reviews = expectOk(
            await listBlocking(viewer, {
                modelId: "author",
                entryIds: [locked.entryId, ann.entryId]
            })
        );

        expect(reviews).toEqual([toExpectedRow(annReview, ann, "Ann")]);
    });

    it("leaves out an entry the viewer did not create when the permission is own-only", async () => {
        const { ann } = await createScenario();
        const writerContext = await createUserContext({
            identity: WRITER,
            permissions: CMS_OWN_WRITER
        });
        const own = await createAuthorEntry(writerContext, { name: "Own" });
        const admin = await createUserContext();
        const ownReview = await requestEntryReview(admin, own);
        const viewer = await createViewer({ identity: WRITER, permissions: CMS_OWN_WRITER });

        const reviews = expectOk(
            await listBlocking(viewer, {
                modelId: "author",
                entryIds: [ann.entryId, own.entryId]
            })
        );

        expect(reviews).toEqual([toExpectedRow(ownReview, own, "Own")]);
    });

    it("leaves out an id that has a review but no latest revision", async () => {
        const { admin, ann, annReview } = await createScenario();
        await seedReviewOnTarget(admin, annReview, {
            id: "review-ghost",
            model: AUTHOR_NAMESPACE,
            targetId: "ghost-entry",
            targetRevisionId: "ghost-entry#0001"
        });
        const viewer = await createViewer();

        const reviews = expectOk(
            await listBlocking(viewer, {
                modelId: "author",
                entryIds: ["ghost-entry", ann.entryId]
            })
        );

        expect(reviews).toEqual([toExpectedRow(annReview, ann, "Ann")]);
        expect(latestEntryReads).toEqual([["ghost-entry", ann.entryId]]);
    });

    it("refuses an anonymous identity without reading anything", async () => {
        const { ann } = await createScenario();
        const anonymous = await createViewer({ identity: null, permissions: [] });

        const result = await listBlocking(anonymous, {
            modelId: "author",
            entryIds: [ann.entryId]
        });

        expect(result.error.code).toBe("Security/Identity/NotAuthenticated");
        expect(engineCalls).toEqual([]);
    });

    it("fails with a persistence error when the review list fails", async () => {
        const { ann } = await createScenario();
        const viewer = await createViewer({ legacyPlugins: [failListReviewsByTargets] });

        const result = await listBlocking(viewer, { modelId: "author", entryIds: [ann.entryId] });

        expect(result.error.code).toBe("Workflows/Review/PersistenceError");
    });

    it("fails with a persistence error when the binding lookup fails", async () => {
        const { ann } = await createScenario();
        const viewer = await createViewer({ legacyPlugins: [failGetBoundWorkflow] });

        const result = await listBlocking(viewer, { modelId: "author", entryIds: [ann.entryId] });

        expect(result.error.code).toBe("Workflows/Workflow/PersistenceError");
    });

    it("fails with a persistence error when the latest entries cannot be read", async () => {
        const { ann } = await createScenario();
        const viewer = await createViewer({ legacyPlugins: [failGetLatestEntries] });

        const result = await listBlocking(viewer, { modelId: "author", entryIds: [ann.entryId] });

        expect(result.error.code).toBe("Workflows/Review/PersistenceError");
    });

    it("fails with a persistence error when the entry access check throws", async () => {
        const { ann } = await createScenario();
        const viewer = await createViewer();
        throwingAccessChecks.add("canRead");

        const result = await listBlocking(viewer, { modelId: "author", entryIds: [ann.entryId] });

        expect(result.error.code).toBe("Workflows/Review/PersistenceError");
    });
});
