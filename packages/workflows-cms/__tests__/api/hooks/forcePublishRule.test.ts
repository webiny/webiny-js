import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { PublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/PublishEntry/index.js";
import { RepublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/RepublishEntry/index.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { StepRunScope } from "@webiny/workflows/api/features/stepRun/StepRunScope/index.js";
import { GetActiveTargetReviewUseCase } from "@webiny/workflows/api/features/review/GetActiveTargetReview/index.js";
import { OverrideReviewUseCase } from "@webiny/workflows/api/features/review/OverrideReview/index.js";
import { ApprovedReviewPublishRule } from "@webiny/workflows/api/features/publishRule/ApprovedReviewPublishRule/index.js";
import { ForcePublishMarkers } from "@webiny/workflows/api/features/publishRule/ForcePublishMarkers/index.js";
import { createAuthorEntry } from "~tests/api/__helpers/entries.js";
import { expectOk } from "~tests/api/__helpers/entries.js";
import { getAuthorModel } from "~tests/api/__helpers/entries.js";
import { createTestContext } from "~tests/api/__helpers/testContext.js";
import { ADMIN } from "~tests/api/__helpers/identities.js";
import { createApiKeyIdentity } from "~tests/api/__helpers/identities.js";
import { toActor } from "~tests/api/__helpers/identities.js";
import { throwOnWorkflowsPermissions } from "~tests/api/__helpers/ThrowingWorkflowsPermissions.js";
import { CMS_PUBLISHER } from "~tests/api/__helpers/permissions.js";
import { CMS_FORCE_PUBLISHER } from "~tests/api/__helpers/permissions.js";
import { WORKFLOWS_EDITOR } from "~tests/api/__helpers/permissions.js";
import { approveEntryReview } from "~tests/api/__helpers/engine.js";
import { readEntry } from "~tests/api/__helpers/engine.js";
import { rejectEntryReview } from "~tests/api/__helpers/engine.js";
import { requestEntryReview } from "~tests/api/__helpers/engine.js";

const publish = async (context: CmsContext, entry: CmsEntry) => {
    const model = await getAuthorModel(context);
    return context.container.resolve(PublishEntryUseCase).execute(model, entry.id);
};

const republish = async (context: CmsContext, entry: CmsEntry) => {
    const model = await getAuthorModel(context);
    return context.container.resolve(RepublishEntryUseCase).execute(model, entry.id);
};

const toMarker = (entry: CmsEntry) => {
    return { namespace: "cms.author", revisionId: entry.id };
};

const publishAndReadMarker = async (
    context: CmsContext,
    entry: CmsEntry,
    action: (context: CmsContext, entry: CmsEntry) => Promise<unknown> = publish
) => {
    const markers = context.container.resolve(ForcePublishMarkers);
    return markers.run(async () => {
        await action(context, entry);
        return markers.has(toMarker(entry));
    });
};

const overrideEntryReview = async (context: CmsContext, entry: CmsEntry) => {
    return expectOk(
        await context.container.resolve(OverrideReviewUseCase).execute({
            model: "cms.author",
            targetRevisionId: entry.id,
            actor: toActor(ADMIN)
        })
    );
};

describe("CMS force publish rule", () => {
    it("blocks an admin without the force publish flag", async () => {
        const context = await createTestContext({
            identity: ADMIN,
            permissions: [...CMS_PUBLISHER, WORKFLOWS_EDITOR]
        });
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await requestEntryReview(context, entry);

        const blocked = await publish(context, entry);

        expect(blocked.error.code).toBe("Workflows/Review/PublishBlocked");
        expect((await readEntry(context, entry.id)).status).toBe("draft");
    });

    it("lets a force publisher publish without a review, in progress or rejected", async () => {
        const context = await createTestContext({
            identity: ADMIN,
            permissions: CMS_FORCE_PUBLISHER
        });
        const noReview = await createAuthorEntry(context, { name: "No review" });
        const inProgress = await createAuthorEntry(context, { name: "In progress" });
        const rejected = await createAuthorEntry(context, { name: "Rejected" });
        await requestEntryReview(context, inProgress);
        await rejectEntryReview(context, await requestEntryReview(context, rejected));

        const noReviewResult = await publish(context, noReview);
        const inProgressResult = await publish(context, inProgress);
        const rejectedResult = await publish(context, rejected);

        expect(noReviewResult.isOk()).toBe(true);
        expect(inProgressResult.isOk()).toBe(true);
        expect(rejectedResult.isOk()).toBe(true);
        expect((await readEntry(context, inProgress.id)).status).toBe("published");
    });

    it("lets an api key with a matching scope publish and overrides the review", async () => {
        const apiKey = createApiKeyIdentity(CMS_FORCE_PUBLISHER);
        const context = await createTestContext({
            identity: apiKey,
            permissions: apiKey.permissions
        });
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await requestEntryReview(context, entry);

        const published = await publish(context, entry);

        expect(published.isOk()).toBe(true);
        expect((await readEntry(context, entry.id)).status).toBe("published");
        const review = await context.container
            .resolve(GetActiveTargetReviewUseCase)
            .execute({ model: "cms.author", targetRevisionId: entry.id });
        expect(review.value?.state).toBe("overridden");
    });

    it("blocks an api key without the force publish flag", async () => {
        const apiKey = createApiKeyIdentity([...CMS_PUBLISHER, WORKFLOWS_EDITOR]);
        const context = await createTestContext({
            identity: apiKey,
            permissions: apiKey.permissions
        });
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await requestEntryReview(context, entry);

        const blocked = await publish(context, entry);

        expect(blocked.error.code).toBe("Workflows/Review/PublishBlocked");
    });

    it("blocks a scope for another model", async () => {
        const context = await createTestContext({
            identity: ADMIN,
            permissions: [
                ...CMS_PUBLISHER,
                { name: "workflows", forcePublish: [{ app: "cms", targets: ["product"] }] }
            ]
        });
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await requestEntryReview(context, entry);

        const blocked = await publish(context, entry);

        expect(blocked.error.code).toBe("Workflows/Review/PublishBlocked");
    });

    it("blocks a full access identity inside withoutAuthorization", async () => {
        const context = await createTestContext({ identity: ADMIN });
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await requestEntryReview(context, entry);
        const identityContext = context.container.resolve(IdentityContext);

        const blocked = await identityContext.withoutAuthorization(() => publish(context, entry));

        expect(blocked.error.code).toBe("Workflows/Review/PublishBlocked");
    });

    it("lets a force publisher republish an unpublished in-review revision", async () => {
        const context = await createTestContext({
            identity: ADMIN,
            permissions: CMS_FORCE_PUBLISHER
        });
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await requestEntryReview(context, entry);

        const republished = await republish(context, entry);

        expect(republished.isOk()).toBe(true);
        expect((await readEntry(context, entry.id)).status).toBe("published");
    });

    it("lets an admin without the flag publish and republish an overridden revision", async () => {
        const context = await createTestContext({ identity: ADMIN });
        const toPublish = await createAuthorEntry(context, { name: "Publish" });
        const toRepublish = await createAuthorEntry(context, { name: "Republish" });
        await requestEntryReview(context, toPublish);
        await requestEntryReview(context, toRepublish);
        await overrideEntryReview(context, toPublish);
        await overrideEntryReview(context, toRepublish);

        const published = await publish(context, toPublish);
        const republished = await republish(context, toRepublish);

        expect(published.isOk()).toBe(true);
        expect(republished.isOk()).toBe(true);
    });

    it("does not force publish when no marker scope is open", async () => {
        const context = await createTestContext({
            identity: ADMIN,
            permissions: CMS_FORCE_PUBLISHER
        });
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await requestEntryReview(context, entry);

        const result = await context.container.resolve(ApprovedReviewPublishRule).check({
            namespace: "cms.author",
            targetRevisionId: entry.id,
            allowForcePublish: true
        });

        expect(result.error?.code).toBe("Workflows/Review/PublishBlocked");
    });

    it("marks only when the override let the publish through", async () => {
        const context = await createTestContext({
            identity: ADMIN,
            permissions: CMS_FORCE_PUBLISHER
        });
        const inProgress = await createAuthorEntry(context, { name: "In progress" });
        const approved = await createAuthorEntry(context, { name: "Approved" });
        await requestEntryReview(context, inProgress);
        await approveEntryReview(context, await requestEntryReview(context, approved));
        const model = await getAuthorModel(context);
        const alreadyPublished = expectOk(
            await context.container.resolve(CreateEntryUseCase).execute(model, {
                values: { name: "Imported" },
                status: "published",
                location: { folderId: "root" }
            })
        );

        expect(await publishAndReadMarker(context, inProgress)).toBe(true);
        expect(await publishAndReadMarker(context, approved)).toBe(false);
        expect(await publishAndReadMarker(context, alreadyPublished, republish)).toBe(false);
    });

    it("does not mark on a model without a workflow", async () => {
        const context = await createTestContext({
            identity: ADMIN,
            permissions: CMS_FORCE_PUBLISHER,
            withWorkflow: false
        });
        const entry = await createAuthorEntry(context, { name: "Unbound" });

        expect(await publishAndReadMarker(context, entry)).toBe(false);
    });

    it("does not mark on a private model", async () => {
        const context = await createTestContext({
            identity: ADMIN,
            permissions: CMS_FORCE_PUBLISHER,
            privateModel: true,
            withWorkflow: false
        });
        const entry = await createAuthorEntry(context, { name: "Private" });

        expect(await publishAndReadMarker(context, entry)).toBe(false);
    });

    it("fails the publish when reading the permission throws", async () => {
        const context = await createTestContext({
            identity: ADMIN,
            permissions: CMS_FORCE_PUBLISHER,
            legacyPlugins: [throwOnWorkflowsPermissions]
        });
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await requestEntryReview(context, entry);

        const failed = await publish(context, entry);

        expect(failed.isFail()).toBe(true);
        expect(failed.error.message).toBe("Loading the identity's permissions failed.");
        expect((await readEntry(context, entry.id)).status).toBe("draft");
    });

    it("refuses the override inside a workflow step run scope", async () => {
        const context = await createTestContext({
            identity: ADMIN,
            permissions: CMS_FORCE_PUBLISHER
        });
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await requestEntryReview(context, entry);
        const markers = context.container.resolve(ForcePublishMarkers);
        const stepRunScope = context.container.resolve(StepRunScope);
        const rule = context.container.resolve(ApprovedReviewPublishRule);
        const params = {
            namespace: "cms.author",
            targetRevisionId: entry.id,
            allowForcePublish: true
        };

        const inScope = await markers.run(() => stepRunScope.run(() => rule.check(params)));
        const outsideScope = await markers.run(() => rule.check(params));

        expect(inScope.error?.code).toBe("Workflows/Review/PublishBlocked");
        expect(outsideScope.isOk()).toBe(true);
    });
});
