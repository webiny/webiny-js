import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import { CreateExperimentUseCase } from "@webiny/api-website-builder/features/experiments/CreateExperiment/index.js";
import { CreateVariantUseCase } from "@webiny/api-website-builder/features/variants/CreateVariant/index.js";
import { UpdateVariantUseCase } from "@webiny/api-website-builder/features/variants/UpdateVariant/index.js";
import { PublishPageUseCase } from "@webiny/api-website-builder/features/pages/PublishPage/index.js";
import { GetActiveTargetReviewUseCase } from "@webiny/workflows/api/features/review/GetActiveTargetReview/index.js";
import { createUserContext } from "~tests/api/__helpers/userContext.js";
import { createPage } from "~tests/api/__helpers/pages.js";
import { expectOk } from "~tests/api/__helpers/pages.js";
import { readPage } from "~tests/api/__helpers/engine.js";
import { requestPageReview } from "~tests/api/__helpers/engine.js";
import { storeWbWorkflow } from "~tests/api/__helpers/engine.js";
import { ADMIN } from "~tests/api/__helpers/identities.js";
import { WB_PUBLISHER_WITHOUT_FORCE_PUBLISH } from "~tests/api/__helpers/identities.js";
import { WB_FORCE_PUBLISHER } from "~tests/api/__helpers/identities.js";
import { captureLoggedErrors } from "~tests/api/__helpers/CapturingLogger.js";
import { loggedErrors } from "~tests/api/__helpers/CapturingLogger.js";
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

describe("variants on a reviewed site", () => {
    const createVariant = async (context: CmsContext) => {
        const page = await createPage(context, { title: "Page A" });
        const experiment = expectOk(
            await context.container.resolve(CreateExperimentUseCase).execute({
                pageEntryId: page.entryId,
                baselineRevisionId: page.id,
                name: "Experiment A"
            })
        );
        return expectOk(
            await context.container
                .resolve(CreateVariantUseCase)
                .execute({ experimentId: experiment.id, name: "Variant A" })
        );
    };

    const updateVariant = (
        context: CmsContext,
        id: string,
        data: { status?: "ready"; name?: string }
    ) => {
        return context.container.resolve(UpdateVariantUseCase).execute({ id, data });
    };

    it("lets a publisher without force publish draft a variant but not mark it ready", async () => {
        const setup = await createUserContext();
        await storeWbWorkflow(setup);
        const variant = await createVariant(setup);
        const context = await createUserContext({
            permissions: WB_PUBLISHER_WITHOUT_FORCE_PUBLISH
        });

        const drafted = await updateVariant(context, variant.id, { name: "Renamed" });
        const ready = await updateVariant(context, variant.id, { status: "ready" });

        expect(drafted.isOk()).toBe(true);
        expect(ready.isFail()).toBe(true);
        expect(ready.error.code).toBe("Workflows/Variant/NotAuthorized");
    });

    it("lets a force publisher mark a variant ready and blocks others from changing it", async () => {
        const setup = await createUserContext();
        await storeWbWorkflow(setup);
        const variant = await createVariant(setup);
        const forcePublisher = await createUserContext({ permissions: WB_FORCE_PUBLISHER });
        const publisher = await createUserContext({
            permissions: WB_PUBLISHER_WITHOUT_FORCE_PUBLISH
        });

        const ready = await updateVariant(forcePublisher, variant.id, { status: "ready" });
        const changed = await updateVariant(publisher, variant.id, { name: "Renamed" });

        expect(ready.isOk()).toBe(true);
        expect(changed.isFail()).toBe(true);
        expect(changed.error.code).toBe("Workflows/Variant/NotAuthorized");
    });

    it("lets a publisher without force publish mark a variant ready when no workflow is bound", async () => {
        const setup = await createUserContext();
        const variant = await createVariant(setup);
        const context = await createUserContext({
            permissions: WB_PUBLISHER_WITHOUT_FORCE_PUBLISH
        });

        const ready = await updateVariant(context, variant.id, { status: "ready" });

        expect(ready.isOk()).toBe(true);
    });
});
