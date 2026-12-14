import { beforeEach, describe, expect, it } from "vitest";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import { PublishPageUseCase } from "@webiny/api-website-builder/features/pages/PublishPage/index.js";
import { GetActiveTargetReviewUseCase } from "@webiny/workflows/api/features/review/GetActiveTargetReview/index.js";
import { createUserContext } from "~tests/api/__helpers/userContext.js";
import { createPage, expectOk } from "~tests/api/__helpers/pages.js";
import { readPage, requestPageReview, storeWbWorkflow } from "~tests/api/__helpers/engine.js";
import {
    ADMIN,
    WB_PUBLISHER_WITHOUT_FORCE_PUBLISH,
    WB_FORCE_PUBLISHER
} from "~tests/api/__helpers/identities.js";
import { captureLoggedErrors, loggedErrors } from "~tests/api/__helpers/CapturingLogger.js";
import { failTargetSync } from "~tests/api/__helpers/FailingReviewTargetSync.js";

const publish = (context: CmsContext, id: string) => {
    return context.container.resolve(PublishPageUseCase).execute({ id });
};

const readReview = async (context: CmsContext, revisionId: string) => {
    return expectOk(
        await context.container
            .resolve(GetActiveTargetReviewUseCase)
            .execute({ model: "wb.page", targetRevisionId: revisionId })
    );
};

beforeEach(() => {
    loggedErrors.length = 0;
});

describe("force publish of a page", () => {
    it("lets a force publisher publish an in-review page and marks the review overridden", async () => {
        const context = await createUserContext({
            permissions: WB_FORCE_PUBLISHER,
            legacyPlugins: [captureLoggedErrors]
        });
        await storeWbWorkflow(context);
        const page = await createPage(context, { title: "In review" });
        await requestPageReview(context, page);

        const result = await publish(context, page.id);

        expect(result.isOk()).toBe(true);
        const review = await readReview(context, page.id);
        expect(review?.state).toBe("overridden");
        expect(review?.overriddenBy?.id).toBe(ADMIN.id);
        expect((await readPage(context, page.id)).status).toBe("published");
        expect(loggedErrors).toEqual([]);
    });

    it("still blocks an admin without the flag", async () => {
        const context = await createUserContext({
            permissions: WB_PUBLISHER_WITHOUT_FORCE_PUBLISH,
            legacyPlugins: [captureLoggedErrors]
        });
        await storeWbWorkflow(context);
        const page = await createPage(context, { title: "In review" });
        await requestPageReview(context, page);

        await expect(publish(context, page.id)).rejects.toMatchObject({
            code: "Workflows/Review/PublishBlocked"
        });

        expect((await readReview(context, page.id))?.state).toBe("inProgress");
    });

    it("logs and still succeeds when marking fails", async () => {
        const setup = await createUserContext();
        await storeWbWorkflow(setup);
        const page = await createPage(setup, { title: "In review" });
        await requestPageReview(setup, page);
        const context = await createUserContext({
            permissions: WB_FORCE_PUBLISHER,
            legacyPlugins: [captureLoggedErrors, failTargetSync]
        });

        const result = await publish(context, page.id);

        expect(result.isOk()).toBe(true);
        expect((await readPage(context, page.id)).status).toBe("published");
        expect(loggedErrors).toHaveLength(1);
    });
});
