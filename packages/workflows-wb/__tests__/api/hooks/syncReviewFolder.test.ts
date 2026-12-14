import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import type { WbPage } from "@webiny/api-website-builder/domain/page/abstractions.js";
import { MovePageUseCase } from "@webiny/api-website-builder/features/pages/MovePage/index.js";
import { PageAfterUpdateEvent } from "@webiny/api-website-builder/features/pages/UpdatePage/events.js";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import { ReviewRepository } from "@webiny/workflows/api/domain/review/abstractions/ReviewRepository.js";
import { createUserContext } from "~tests/api/__helpers/userContext.js";
import { createPage } from "~tests/api/__helpers/pages.js";
import { expectOk } from "~tests/api/__helpers/pages.js";
import { approvePageReview } from "~tests/api/__helpers/engine.js";
import { cancelPageReview } from "~tests/api/__helpers/engine.js";
import { readPage } from "~tests/api/__helpers/engine.js";
import { requestPageReview } from "~tests/api/__helpers/engine.js";
import { storeWbWorkflow } from "~tests/api/__helpers/engine.js";
import { ADMIN } from "~tests/api/__helpers/identities.js";
import { REASSIGNER } from "~tests/api/__helpers/identities.js";
import { REVIEWER } from "~tests/api/__helpers/identities.js";
import { WB_READER } from "~tests/api/__helpers/identities.js";
import { WORKFLOWS_REASSIGN } from "~tests/api/__helpers/identities.js";
import { folderLevels } from "~tests/api/__helpers/FakeFolderLevelPermissions.js";
import { captureLoggedErrors } from "~tests/api/__helpers/CapturingLogger.js";
import { loggedErrors } from "~tests/api/__helpers/CapturingLogger.js";
import { createWbFolder } from "~tests/api/__helpers/aco.js";
import { registerAco } from "~tests/api/__helpers/aco.js";
import { failSyncTargetFolder } from "~tests/api/__helpers/failSyncTargetFolder.js";
import { throwSyncTargetFolder } from "~tests/api/__helpers/throwSyncTargetFolder.js";
import { ListWebsiteBuilderPageReviewsUseCase } from "~/api/features/wrappers/ListWebsiteBuilderPageReviews/index.js";
import type { ListWebsiteBuilderPageReviewsInput } from "~/api/features/wrappers/ListWebsiteBuilderPageReviews/index.js";

const move = (context: CmsContext, page: WbPage, folderId: string) => {
    return context.container.resolve(MovePageUseCase).execute({ id: page.id, folderId });
};

/**
 * Publishes the after-update event of an update that moved the page to `folderId`. `UpdatePage`
 * hands `location` to the CMS update, which applies only `wbyAco_location`, so a page update does
 * not relocate the page today; the handler is driven with the event it would receive.
 */
const publishFolderUpdate = (context: CmsContext, page: WbPage, folderId: string) => {
    return context.container.resolve(EventPublisher).publish(
        new PageAfterUpdateEvent({
            original: page,
            input: { id: page.id, data: { location: { folderId } } },
            page: { ...page, location: { folderId } }
        })
    );
};

const readReviewFolder = async (context: CmsContext, reviewId: string) => {
    const review = expectOk(await context.container.resolve(ReviewRepository).get(reviewId));
    return review.targetContext.folder;
};

const listIds = async (context: CmsContext, input: ListWebsiteBuilderPageReviewsInput) => {
    const page = expectOk(
        await context.container.resolve(ListWebsiteBuilderPageReviewsUseCase).execute(input)
    );
    return page.items.map(item => item.review.id);
};

/**
 * The admin stores the pages workflow and creates three page folders (moves need real ones);
 * "Page A" in the first folder has a review: approved unless `cancelled`.
 */
const createScenario = async (legacyPlugins: unknown[] = [], cancelled = false) => {
    const admin = await createUserContext({ legacyPlugins: [registerAco, ...legacyPlugins] });
    await storeWbWorkflow(admin);
    const folders = [
        await createWbFolder(admin, { title: "One", slug: "one" }),
        await createWbFolder(admin, { title: "Two", slug: "two" }),
        await createWbFolder(admin, { title: "Three", slug: "three" })
    ];
    const page = await createPage(admin, { title: "Page A", folderId: folders[0].id });
    const requested = await requestPageReview(admin, page);
    let review;
    if (cancelled) {
        review = await cancelPageReview(admin, requested);
    } else {
        review = await approvePageReview(admin, requested);
    }
    return { admin, page, review, folders };
};

beforeEach(() => {
    loggedErrors.length = 0;
});

afterEach(() => {
    folderLevels.clear();
});

describe("Website Builder review folder sync", () => {
    it("writes the new folder into an approved review when the page moves", async () => {
        const { admin, page, review, folders } = await createScenario();
        const before = expectOk(await admin.container.resolve(ReviewRepository).get(review.id));

        const moved = await move(admin, page, folders[1].id);

        expect(moved.isOk()).toBe(true);
        expect(await readReviewFolder(admin, review.id)).toEqual({
            id: folders[1].id,
            type: "wb:page"
        });
        const after = expectOk(await admin.container.resolve(ReviewRepository).get(review.id));
        expect(after.state).toBe("approved");
        expect(after.lastChangedOn).toBe(before.lastChangedOn);
    });

    it("clears the folder when the page moves to the root", async () => {
        const { admin, page, review } = await createScenario();

        expect((await move(admin, page, "root")).isOk()).toBe(true);

        expect(await readReviewFolder(admin, review.id)).toBeNull();
    });

    it("writes the new folder when an update changes the page's folder", async () => {
        const { admin, page, review, folders } = await createScenario();

        await publishFolderUpdate(admin, page, folders[1].id);

        expect(await readReviewFolder(admin, review.id)).toEqual({
            id: folders[1].id,
            type: "wb:page"
        });
    });

    it("leaves a cancelled review's folder alone", async () => {
        const { admin, page, review, folders } = await createScenario([], true);

        expect((await move(admin, page, folders[1].id)).isOk()).toBe(true);

        expect((await readReviewFolder(admin, review.id))?.id).toBe(folders[0].id);
    });

    it("hides the review from viewers who cannot read the page's new folder", async () => {
        const { admin, page, review, folders } = await createScenario();
        folderLevels.set(
            folders[1].id,
            new Map([
                [ADMIN.id, "owner"],
                [REASSIGNER.id, "no-access"],
                [REVIEWER.id, "no-access"]
            ])
        );
        const asReassigner = () => {
            return createUserContext({
                identity: REASSIGNER,
                permissions: [...WB_READER, WORKFLOWS_REASSIGN]
            });
        };
        const asReviewer = () => {
            return createUserContext({ identity: REVIEWER, permissions: WB_READER });
        };

        const allBefore = await listIds(await asReassigner(), { scope: "all" });
        const assignedBefore = await listIds(await asReviewer(), { scope: "assignedToMe" });
        expect((await move(admin, page, folders[1].id)).isOk()).toBe(true);
        const allAfter = await listIds(await asReassigner(), { scope: "all" });
        const assignedAfter = await listIds(await asReviewer(), { scope: "assignedToMe" });

        expect(allBefore).toEqual([review.id]);
        expect(assignedBefore).toEqual([review.id]);
        expect(allAfter).toEqual([]);
        expect(assignedAfter).toEqual([]);
    });

    it("keeps the move when the folder sync fails and logs it (R81)", async () => {
        const { admin, page, folders } = await createScenario([
            captureLoggedErrors,
            failSyncTargetFolder
        ]);

        const moved = await move(admin, page, folders[1].id);

        expect(moved.isOk()).toBe(true);
        expect((await readPage(admin, page.id)).location?.folderId).toBe(folders[1].id);
        expect(loggedErrors).toEqual([
            {
                message: "Could not update the folder of the reviews of a moved page.",
                fields: expect.objectContaining({ model: "wb.page", targetId: page.entryId })
            }
        ]);
    });

    it("keeps the move and the update when the folder sync throws and logs it (R81)", async () => {
        const { admin, page, folders } = await createScenario([
            captureLoggedErrors,
            throwSyncTargetFolder
        ]);

        const moved = await move(admin, page, folders[1].id);
        await publishFolderUpdate(admin, page, folders[2].id);

        expect(moved.isOk()).toBe(true);
        expect((await readPage(admin, page.id)).location?.folderId).toBe(folders[1].id);
        expect(loggedErrors.map(logged => logged.message)).toEqual([
            "Could not update the folder of the reviews of a moved page.",
            "Could not update the folder of the reviews of an updated page."
        ]);
    });
});
