import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Container } from "@webiny/di";
import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import { TrashPageUseCase } from "@webiny/api-website-builder/features/pages/TrashPage/index.js";
import { GetReviewUseCase } from "@webiny/workflows/api/features/review/GetReview/index.js";
import { createUserContext } from "~tests/api/__helpers/userContext.js";
import { createPage } from "~tests/api/__helpers/pages.js";
import { expectOk } from "~tests/api/__helpers/pages.js";
import { approvePageReview } from "~tests/api/__helpers/engine.js";
import { requestPageReview } from "~tests/api/__helpers/engine.js";
import { storeWbWorkflow } from "~tests/api/__helpers/engine.js";
import { createCmsReview } from "~tests/api/__helpers/cmsReview.js";
import { REQUESTER } from "~tests/api/__helpers/identities.js";
import { toActor } from "~tests/api/__helpers/identities.js";
import { WB_DELETER } from "~tests/api/__helpers/identities.js";
import { WB_WRITER } from "~tests/api/__helpers/identities.js";
import { WORKFLOWS_REASSIGN } from "~tests/api/__helpers/identities.js";
import { WRITER } from "~tests/api/__helpers/identities.js";
import { folderLevels } from "~tests/api/__helpers/FakeFolderLevelPermissions.js";
import { countEngineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { engineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { mismatchedTargetRevisions } from "~tests/api/__helpers/ScriptedWbPageTargetReads.js";
import { nullTargetRevisions } from "~tests/api/__helpers/ScriptedWbPageTargetReads.js";
import { scriptTargetReads } from "~tests/api/__helpers/ScriptedWbPageTargetReads.js";
import { throwingTargetRevisions } from "~tests/api/__helpers/ScriptedWbPageTargetReads.js";
import { throwingAccessChecks } from "~tests/api/__helpers/ThrowingWbPageAccess.js";
import { throwOnAccessChecks } from "~tests/api/__helpers/ThrowingWbPageAccess.js";
import { RecordingEventPublisher } from "~tests/api/__helpers/RecordingEventPublisher.js";
import { recordedEvents } from "~tests/api/__helpers/RecordingEventPublisher.js";
import { CreatePageRevisionFromUseCase } from "@webiny/api-website-builder/features/pages/CreatePageRevisionFrom/index.js";
import { CancelWebsiteBuilderPageReviewsForDeleteUseCase } from "~/api/features/wrappers/CancelWebsiteBuilderPageReviewsForDelete/index.js";

const createScenario = async () => {
    const admin = await createUserContext();
    await storeWbWorkflow(admin);
    const page = await createPage(admin, { title: "Page A" });
    const review = await requestPageReview(admin, page);
    return { admin, page, review };
};

const createDeleterContext = (
    permissions: SecurityPermission[] = [...WB_DELETER, WORKFLOWS_REASSIGN],
    identity: IdentityData = WRITER
) => {
    recordedEvents.length = 0;
    return createUserContext({
        identity,
        permissions,
        legacyPlugins: [
            countEngineCalls,
            scriptTargetReads,
            throwOnAccessChecks,
            (container: Container) => {
                container.registerDecorator(RecordingEventPublisher);
            }
        ]
    });
};

const cancelForDelete = (
    context: CmsContext,
    input: CancelWebsiteBuilderPageReviewsForDeleteUseCase.Input
) => {
    return context.container
        .resolve(CancelWebsiteBuilderPageReviewsForDeleteUseCase)
        .execute(input);
};

describe("WB cancel-for-delete wrapper", () => {
    beforeEach(() => {
        engineCalls.length = 0;
    });

    afterEach(() => {
        folderLevels.clear();
        throwingTargetRevisions.clear();
        mismatchedTargetRevisions.clear();
        nullTargetRevisions.clear();
        throwingAccessChecks.clear();
    });

    it("lets a user who may trash the page cancel its review, then trash it", async () => {
        const { admin, page, review } = await createScenario();
        const deleter = await createDeleterContext();
        const trashPage = deleter.container.resolve(TrashPageUseCase);

        await expect(trashPage.execute({ id: page.id })).rejects.toMatchObject({
            code: "Workflows/Review/ActiveReviewOnTrash"
        });
        engineCalls.length = 0;
        const cancelled = expectOk(
            await cancelForDelete(deleter, { targetId: page.entryId, action: "trash" })
        );
        const cancelCalls = [...engineCalls];
        const trashed = await trashPage.execute({ id: page.id });

        expect(cancelled.map(item => item.id)).toEqual([review.id]);
        expect(cancelCalls).toEqual(["ListTargetReviews", "CancelTargetReviews", "CancelReview"]);
        const facts = recordedEvents
            .filter(event => event.eventType === "Workflows/Review/Cancelled")
            .map(event => event.payload.fact);
        expect(facts).toEqual([
            expect.objectContaining({ actor: toActor(WRITER), reason: "content trashed" })
        ]);
        expect(trashed.isOk()).toBe(true);
        const stored = expectOk(
            await admin.container.resolve(GetReviewUseCase).execute({ id: review.id })
        );
        expect(stored.state).toBe("cancelled");
    });

    it("refuses a user who cannot delete the page, and keeps the review", async () => {
        const { admin, page, review } = await createScenario();
        const writer = await createUserContext({
            identity: WRITER,
            permissions: WB_WRITER,
            legacyPlugins: [countEngineCalls]
        });

        const result = await cancelForDelete(writer, { targetId: page.entryId, action: "trash" });

        expect(result.error.code).toBe("Workflows/Workflow/NotAuthorized");
        expect(result.error.data).toEqual({ action: "cancel the review to delete this content" });
        expect(engineCalls).toEqual([]);
        const stored = expectOk(
            await admin.container.resolve(GetReviewUseCase).execute({ id: review.id })
        );
        expect(stored.state).toBe("inProgress");
    });

    it("answers a user without page delete permission the same for a page with and without a review", async () => {
        const { admin, page } = await createScenario();
        const idle = await createPage(admin, { title: "Page B" });
        const writer = await createUserContext({
            identity: WRITER,
            permissions: WB_WRITER,
            legacyPlugins: [countEngineCalls]
        });

        const withReview = await cancelForDelete(writer, {
            targetId: page.entryId,
            action: "trash"
        });
        const withoutReview = await cancelForDelete(writer, {
            targetId: idle.entryId,
            action: "trash"
        });
        const missing = await cancelForDelete(writer, {
            targetId: "missing-page",
            action: "trash"
        });

        expect(withReview.error.code).toBe("Workflows/Workflow/NotAuthorized");
        expect(withoutReview.error.code).toBe(withReview.error.code);
        expect(withoutReview.error.data).toEqual(withReview.error.data);
        expect(missing.error.code).toBe(withReview.error.code);
        expect(missing.error.data).toEqual(withReview.error.data);
        expect(engineCalls).toEqual([]);
    });

    it("cancels nothing for a user who cannot delete this page, the same as for a page without a review", async () => {
        const admin = await createUserContext();
        await storeWbWorkflow(admin);
        const page = await createPage(admin, { title: "Locked", folderId: "folder-locked" });
        const review = await requestPageReview(admin, page);
        const idle = await createPage(admin, { title: "Idle", folderId: "folder-locked" });
        folderLevels.set("folder-locked", new Map([[WRITER.id, "viewer"]]));
        const deleter = await createDeleterContext();

        const withReview = await cancelForDelete(deleter, {
            targetId: page.entryId,
            action: "trash"
        });
        const withoutReview = await cancelForDelete(deleter, {
            targetId: idle.entryId,
            action: "trash"
        });

        expect(expectOk(withReview)).toEqual([]);
        expect(expectOk(withoutReview)).toEqual([]);
        expect(engineCalls).toEqual(["ListTargetReviews", "ListTargetReviews"]);
        const stored = expectOk(
            await admin.container.resolve(GetReviewUseCase).execute({ id: review.id })
        );
        expect(stored.state).toBe("inProgress");
    });

    it("cancels nothing when no review is in progress", async () => {
        const admin = await createUserContext();
        await storeWbWorkflow(admin);
        const page = await createPage(admin, { title: "Page A" });
        await approvePageReview(admin, await requestPageReview(admin, page));
        const deleter = await createDeleterContext();

        const cancelled = expectOk(
            await cancelForDelete(deleter, { targetId: page.entryId, action: "delete" })
        );

        expect(cancelled).toEqual([]);
        expect(engineCalls).toEqual(["ListTargetReviews"]);
    });

    it("cancels nothing for a Headless CMS entry's review, and refuses an anonymous identity", async () => {
        const admin = await createUserContext();
        const cmsReview = await createCmsReview(admin);
        const deleter = await createDeleterContext();
        const anonymous = await createUserContext({
            identity: null,
            permissions: [],
            legacyPlugins: [countEngineCalls]
        });
        engineCalls.length = 0;

        const otherApp = expectOk(
            await cancelForDelete(deleter, { targetId: cmsReview.targetId, action: "trash" })
        );
        const unauthenticated = await cancelForDelete(anonymous, {
            targetId: cmsReview.targetId,
            action: "trash"
        });

        expect(otherApp).toEqual([]);
        expect(engineCalls).toEqual(["ListTargetReviews"]);
        expect(unauthenticated.error.code).toBe("Security/Identity/NotAuthenticated");
        const stored = expectOk(
            await admin.container.resolve(GetReviewUseCase).execute({ id: cmsReview.id })
        );
        expect(stored.state).toBe("inProgress");
    });

    it("reports a missing target by the page id, and cancels nothing", async () => {
        const { admin, page, review } = await createScenario();
        const deleter = await createDeleterContext();
        nullTargetRevisions.add(page.id);

        const result = await cancelForDelete(deleter, { targetId: page.entryId, action: "trash" });

        expect(result.error.code).toBe("Workflows/Review/TargetNotFound");
        expect(result.error.data).toEqual({ model: "wb.page", targetId: page.entryId });
        expect(engineCalls).toEqual(["ListTargetReviews"]);
        const stored = expectOk(
            await admin.container.resolve(GetReviewUseCase).execute({ id: review.id })
        );
        expect(stored.state).toBe("inProgress");
    });

    it("fails with a persistence error when the target read throws, and cancels nothing", async () => {
        const { admin, page, review } = await createScenario();
        const deleter = await createDeleterContext();
        throwingTargetRevisions.add(page.id);

        const result = await cancelForDelete(deleter, { targetId: page.entryId, action: "trash" });

        expect(result.error.code).toBe("Workflows/Review/PersistenceError");
        expect(engineCalls).toEqual(["ListTargetReviews"]);
        const stored = expectOk(
            await admin.container.resolve(GetReviewUseCase).execute({ id: review.id })
        );
        expect(stored.state).toBe("inProgress");
    });

    it("fails with a persistence error when the entity-level delete check throws", async () => {
        const { admin, page, review } = await createScenario();
        const deleter = await createDeleterContext();
        throwingAccessChecks.add("canDeleteAnyPage");

        const result = await cancelForDelete(deleter, { targetId: page.entryId, action: "trash" });

        expect(result.error.code).toBe("Workflows/Review/PersistenceError");
        expect(engineCalls).toEqual([]);
        const stored = expectOk(
            await admin.container.resolve(GetReviewUseCase).execute({ id: review.id })
        );
        expect(stored.state).toBe("inProgress");
    });

    it("fails with a persistence error when the page delete check throws", async () => {
        const { admin, page, review } = await createScenario();
        const deleter = await createDeleterContext();
        throwingAccessChecks.add("canDelete");

        const result = await cancelForDelete(deleter, { targetId: page.entryId, action: "trash" });

        expect(result.error.code).toBe("Workflows/Review/PersistenceError");
        expect(engineCalls).toEqual(["ListTargetReviews"]);
        const stored = expectOk(
            await admin.container.resolve(GetReviewUseCase).execute({ id: review.id })
        );
        expect(stored.state).toBe("inProgress");
    });

    it("reports a mismatched target by the page id, and cancels nothing", async () => {
        const { admin, page, review } = await createScenario();
        const deleter = await createDeleterContext();
        mismatchedTargetRevisions.add(page.id);

        const result = await cancelForDelete(deleter, { targetId: page.entryId, action: "trash" });

        expect(result.error.code).toBe("Workflows/Review/TargetNotFound");
        expect(result.error.data).toEqual({ model: "wb.page", targetId: page.entryId });
        expect(engineCalls).toEqual(["ListTargetReviews"]);
        const stored = expectOk(
            await admin.container.resolve(GetReviewUseCase).execute({ id: review.id })
        );
        expect(stored.state).toBe("inProgress");
    });

    describe("one revision", () => {
        const createTwoReviewScenario = async () => {
            const { admin, page, review } = await createScenario();
            const second = expectOk(
                await admin.container
                    .resolve(CreatePageRevisionFromUseCase)
                    .execute({ id: page.id })
            );
            const secondReview = await requestPageReview(admin, second);
            return { admin, page, review, second, secondReview };
        };

        it("cancels only the given revision's review and leaves the other in progress", async () => {
            const { admin, page, review, second, secondReview } = await createTwoReviewScenario();
            const deleter = await createDeleterContext();

            const cancelled = expectOk(
                await cancelForDelete(deleter, {
                    targetId: page.entryId,
                    targetRevisionId: second.id,
                    action: "delete"
                })
            );

            expect(cancelled.map(item => item.id)).toEqual([secondReview.id]);
            const facts = recordedEvents
                .filter(event => event.eventType === "Workflows/Review/Cancelled")
                .map(event => event.payload.fact);
            expect(facts).toEqual([
                expect.objectContaining({ actor: toActor(WRITER), reason: "content deleted" })
            ]);
            const getReview = admin.container.resolve(GetReviewUseCase);
            expect(expectOk(await getReview.execute({ id: secondReview.id })).state).toBe(
                "cancelled"
            );
            expect(expectOk(await getReview.execute({ id: review.id })).state).toBe("inProgress");
        });

        it("cancels every revision's review when the revision id is omitted, as before", async () => {
            const { admin, page, review, secondReview } = await createTwoReviewScenario();
            const deleter = await createDeleterContext();

            const cancelled = expectOk(
                await cancelForDelete(deleter, { targetId: page.entryId, action: "trash" })
            );

            expect(cancelled.map(item => item.id).sort()).toEqual(
                [review.id, secondReview.id].sort()
            );
            const getReview = admin.container.resolve(GetReviewUseCase);
            expect(expectOk(await getReview.execute({ id: review.id })).state).toBe("cancelled");
            expect(expectOk(await getReview.execute({ id: secondReview.id })).state).toBe(
                "cancelled"
            );
        });

        it("cancels every revision's review when the revision id is null", async () => {
            const { page, review, secondReview } = await createTwoReviewScenario();
            const deleter = await createDeleterContext();

            const cancelled = expectOk(
                await cancelForDelete(deleter, {
                    targetId: page.entryId,
                    targetRevisionId: null,
                    action: "trash"
                })
            );

            expect(cancelled.map(item => item.id).sort()).toEqual(
                [review.id, secondReview.id].sort()
            );
        });

        it("answers an empty list for a revision with no review in progress, and cancels nothing", async () => {
            const { admin, page, review } = await createScenario();
            const second = expectOk(
                await admin.container
                    .resolve(CreatePageRevisionFromUseCase)
                    .execute({ id: page.id })
            );
            const deleter = await createDeleterContext();

            const cancelled = expectOk(
                await cancelForDelete(deleter, {
                    targetId: page.entryId,
                    targetRevisionId: second.id,
                    action: "delete"
                })
            );

            expect(cancelled).toEqual([]);
            const stored = expectOk(
                await admin.container.resolve(GetReviewUseCase).execute({ id: review.id })
            );
            expect(stored.state).toBe("inProgress");
        });

        it("still refuses a user who cannot delete the page, for a revision too", async () => {
            const { admin, page, review, second } = await createTwoReviewScenario();
            const writer = await createUserContext({
                identity: WRITER,
                permissions: WB_WRITER,
                legacyPlugins: [countEngineCalls]
            });

            const result = await cancelForDelete(writer, {
                targetId: page.entryId,
                targetRevisionId: second.id,
                action: "delete"
            });

            expect(result.error.code).toBe("Workflows/Workflow/NotAuthorized");
            expect(engineCalls).toEqual([]);
            const stored = expectOk(
                await admin.container.resolve(GetReviewUseCase).execute({ id: review.id })
            );
            expect(stored.state).toBe("inProgress");
        });
    });

    it("refuses a delete-only user cancelling another user's review, and cancels nothing", async () => {
        const { admin, page, review } = await createScenario();
        const deleter = await createDeleterContext(WB_DELETER);

        const result = await cancelForDelete(deleter, {
            targetId: page.entryId,
            action: "trash"
        });

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("Workflows/Workflow/NotAuthorized");
        expect(
            recordedEvents.filter(event => event.eventType === "Workflows/Review/Cancelled")
        ).toEqual([]);
        const stored = expectOk(
            await admin.container.resolve(GetReviewUseCase).execute({ id: review.id })
        );
        expect(stored.state).toBe("inProgress");
    });

    it("lets the requester cancel their own review without reassign", async () => {
        const { admin, page, review } = await createScenario();
        const requester = await createDeleterContext(WB_DELETER, REQUESTER);

        const cancelled = expectOk(
            await cancelForDelete(requester, { targetId: page.entryId, action: "trash" })
        );

        expect(cancelled.map(item => item.id)).toEqual([review.id]);
        const stored = expectOk(
            await admin.container.resolve(GetReviewUseCase).execute({ id: review.id })
        );
        expect(stored.state).toBe("cancelled");
    });

    it("refuses a requester of only one of two in-progress reviews on the page, and cancels neither", async () => {
        const { admin, page, review } = await createScenario();
        const second = expectOk(
            await admin.container.resolve(CreatePageRevisionFromUseCase).execute({ id: page.id })
        );
        const secondReview = await requestPageReview(admin, second, WRITER);
        const requester = await createDeleterContext(WB_DELETER, REQUESTER);

        const result = await cancelForDelete(requester, {
            targetId: page.entryId,
            action: "trash"
        });

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("Workflows/Workflow/NotAuthorized");
        expect(
            recordedEvents.filter(event => event.eventType === "Workflows/Review/Cancelled")
        ).toEqual([]);
        const getReview = admin.container.resolve(GetReviewUseCase);
        expect(expectOk(await getReview.execute({ id: review.id })).state).toBe("inProgress");
        expect(expectOk(await getReview.execute({ id: secondReview.id })).state).toBe("inProgress");
    });

    it("lets a user with reassign cancel another user's review", async () => {
        const { admin, page, review } = await createScenario();
        const reassigner = await createDeleterContext([...WB_DELETER, WORKFLOWS_REASSIGN]);

        const cancelled = expectOk(
            await cancelForDelete(reassigner, { targetId: page.entryId, action: "trash" })
        );

        expect(cancelled.map(item => item.id)).toEqual([review.id]);
        const stored = expectOk(
            await admin.container.resolve(GetReviewUseCase).execute({ id: review.id })
        );
        expect(stored.state).toBe("cancelled");
    });
});
