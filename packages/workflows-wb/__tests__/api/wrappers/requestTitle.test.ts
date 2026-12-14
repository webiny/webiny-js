import { beforeEach, describe, expect, it } from "vitest";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import type { WbPage } from "@webiny/api-website-builder/domain/page/abstractions.js";
import { createUserContext } from "~tests/api/__helpers/userContext.js";
import { createPage, expectOk } from "~tests/api/__helpers/pages.js";
import { storeWbWorkflow } from "~tests/api/__helpers/engine.js";
import { REQUESTER, WB_WRITER } from "~tests/api/__helpers/identities.js";
import { countEngineCalls, engineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { RequestWebsiteBuilderPageReviewUseCase } from "~/api/features/wrappers/RequestWebsiteBuilderPageReview/index.js";

const createScenario = async () => {
    const admin = await createUserContext();
    await storeWbWorkflow(admin);
    const requester = await createUserContext({
        identity: REQUESTER,
        permissions: WB_WRITER,
        legacyPlugins: [countEngineCalls]
    });
    return { admin, requester };
};

const request = (context: CmsContext, page: WbPage) => {
    return context.container.resolve(RequestWebsiteBuilderPageReviewUseCase).execute({
        targetId: page.entryId,
        targetRevisionId: page.id
    });
};

describe("WB request review title (D3)", () => {
    beforeEach(() => {
        engineCalls.length = 0;
    });

    it("titles the review with the page title", async () => {
        const { admin, requester } = await createScenario();
        const page = await createPage(admin, { title: "Page A" });

        const review = expectOk(await request(requester, page));

        expect(review.title).toBe("Page A");
    });
});
