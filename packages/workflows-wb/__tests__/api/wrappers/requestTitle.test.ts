import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import type { WbPage } from "@webiny/api-website-builder/domain/page/abstractions.js";
import { createUserContext } from "~tests/api/__helpers/userContext.js";
import { createPage } from "~tests/api/__helpers/pages.js";
import { expectOk } from "~tests/api/__helpers/pages.js";
import { storeWbWorkflow } from "~tests/api/__helpers/engine.js";
import { REQUESTER } from "~tests/api/__helpers/identities.js";
import { WB_WRITER } from "~tests/api/__helpers/identities.js";
import { countEngineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { engineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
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

describe("WB request review title", () => {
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
