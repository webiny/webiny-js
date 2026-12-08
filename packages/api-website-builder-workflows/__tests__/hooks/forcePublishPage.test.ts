import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import { PublishPageUseCase } from "@webiny/api-website-builder/features/pages/PublishPage/index.js";
import { GetActiveTargetReviewUseCase } from "@webiny/api-workflows/features/review/GetActiveTargetReview/index.js";
import { createUserContext } from "~tests/__helpers/userContext.js";
import { createPage } from "~tests/__helpers/pages.js";
import { expectOk } from "~tests/__helpers/pages.js";
import { readPage } from "~tests/__helpers/engine.js";
import { requestPageReview } from "~tests/__helpers/engine.js";
import { savePublishingOverrides } from "~tests/__helpers/engine.js";
import { storeWbWorkflow } from "~tests/__helpers/engine.js";
import { ADMIN } from "~tests/__helpers/identities.js";
import { captureLoggedErrors } from "~tests/__helpers/CapturingLogger.js";
import { loggedErrors } from "~tests/__helpers/CapturingLogger.js";
import { failTargetSync } from "~tests/__helpers/FailingReviewTargetSync.js";

const LISTED_ROWS = [{ userId: ADMIN.id, app: "wb", targets: ["page"] }];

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
    it("lets a listed user publish an in-review page and marks the review overridden", async () => {
        const context = await createUserContext({ legacyPlugins: [captureLoggedErrors] });
        await storeWbWorkflow(context);
        await savePublishingOverrides(context, LISTED_ROWS);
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

    it("still blocks an unlisted user", async () => {
        const context = await createUserContext({ legacyPlugins: [captureLoggedErrors] });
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
        await savePublishingOverrides(setup, LISTED_ROWS);
        const page = await createPage(setup, { title: "In review" });
        await requestPageReview(setup, page);
        const context = await createUserContext({
            legacyPlugins: [captureLoggedErrors, failTargetSync]
        });

        const result = await publish(context, page.id);

        expect(result.isOk()).toBe(true);
        expect((await readPage(context, page.id)).status).toBe("published");
        expect(loggedErrors).toHaveLength(1);
    });
});
