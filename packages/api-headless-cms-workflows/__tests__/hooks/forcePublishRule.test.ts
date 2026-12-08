import { Result } from "@webiny/feature/api";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { PublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/PublishEntry/index.js";
import { RepublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/RepublishEntry/index.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import type { Container } from "@webiny/di";
import { GetWorkflowSettingsUseCase } from "@webiny/api-workflows/features/settings/GetWorkflowSettings/index.js";
import { WorkflowSettingsPersistenceError } from "@webiny/api-workflows/domain/settings/errors.js";
import { StepRunScope } from "@webiny/api-workflows/features/stepRun/StepRunScope/index.js";
import { OverrideReviewUseCase } from "@webiny/api-workflows/features/review/OverrideReview/index.js";
import { ApprovedReviewPublishRule } from "~/features/publishRule/ApprovedReviewPublishRule/index.js";
import { ForcePublishMarkers } from "~/features/publishRule/ForcePublishMarkers/index.js";
import { createAuthorEntry } from "~tests/__helpers/entries.js";
import { expectOk } from "~tests/__helpers/entries.js";
import { getAuthorModel } from "~tests/__helpers/entries.js";
import { createTestContext } from "~tests/__helpers/testContext.js";
import { ADMIN } from "~tests/__helpers/identities.js";
import { NOBODY } from "~tests/__helpers/identities.js";
import { toActor } from "~tests/__helpers/identities.js";
import { approveEntryReview } from "~tests/__helpers/engine.js";
import { readEntry } from "~tests/__helpers/engine.js";
import { rejectEntryReview } from "~tests/__helpers/engine.js";
import { requestEntryReview } from "~tests/__helpers/engine.js";
import { savePublishingOverrides } from "~tests/__helpers/engine.js";

/** Fails settings reads while `failing` is set, so a test can save the rows first. */
const settingsReads = { failing: false };

class FailingGetWorkflowSettings implements GetWorkflowSettingsUseCase.Interface {
    public constructor(private decoratee: GetWorkflowSettingsUseCase.Interface) {}

    public async execute(input?: GetWorkflowSettingsUseCase.Input) {
        if (settingsReads.failing) {
            return Result.fail(new WorkflowSettingsPersistenceError(new Error("Storage is down.")));
        }
        return this.decoratee.execute(input);
    }
}

const FailingGetWorkflowSettingsDecorator = GetWorkflowSettingsUseCase.createDecorator({
    decorator: FailingGetWorkflowSettings,
    dependencies: []
});

const LISTED_ROWS = [{ userId: ADMIN.id, app: "cms", targets: ["author"] }];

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

/** Publishes inside an open marker scope and tells whether the publish was marked as forced. */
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
    it("blocks an unlisted user as today", async () => {
        const context = await createTestContext({ identity: ADMIN });
        await savePublishingOverrides(context, [
            { userId: NOBODY.id, app: "cms", targets: ["author"] }
        ]);
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await requestEntryReview(context, entry);

        const blocked = await publish(context, entry);

        expect(blocked.error.code).toBe("Workflows/Review/PublishBlocked");
        expect((await readEntry(context, entry.id)).status).toBe("draft");
    });

    it("lets a listed user publish without a review, in progress or rejected", async () => {
        const context = await createTestContext({ identity: ADMIN });
        await savePublishingOverrides(context, LISTED_ROWS);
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

    it("blocks an api key whose id matches a listed user", async () => {
        const apiKey: IdentityData = { id: ADMIN.id, type: "api-key", displayName: "CI key" };
        const context = await createTestContext({ identity: apiKey });
        await savePublishingOverrides(context, LISTED_ROWS);
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await requestEntryReview(context, entry);

        const blocked = await publish(context, entry);

        expect(blocked.error.code).toBe("Workflows/Review/PublishBlocked");
    });

    it("lets a listed user republish an unpublished in-review revision", async () => {
        const context = await createTestContext({ identity: ADMIN });
        await savePublishingOverrides(context, LISTED_ROWS);
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await requestEntryReview(context, entry);

        const republished = await republish(context, entry);

        expect(republished.isOk()).toBe(true);
        expect((await readEntry(context, entry.id)).status).toBe("published");
    });

    it("lets an unlisted user publish and republish an overridden revision", async () => {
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
        const context = await createTestContext({ identity: ADMIN });
        await savePublishingOverrides(context, LISTED_ROWS);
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
        const context = await createTestContext({ identity: ADMIN });
        await savePublishingOverrides(context, LISTED_ROWS);
        const inProgress = await createAuthorEntry(context, { name: "In progress" });
        const approved = await createAuthorEntry(context, { name: "Approved" });
        await requestEntryReview(context, inProgress);
        await approveEntryReview(context, await requestEntryReview(context, approved));
        const model = await getAuthorModel(context);
        // Created as published without a review (D134 point 2, R83).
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

    // Each test gets fresh storage, so the unbound and private cases need their own test.
    it("does not mark on a model without a workflow", async () => {
        const context = await createTestContext({ identity: ADMIN, withWorkflow: false });
        await savePublishingOverrides(context, LISTED_ROWS);
        const entry = await createAuthorEntry(context, { name: "Unbound" });

        expect(await publishAndReadMarker(context, entry)).toBe(false);
    });

    it("does not mark on a private model", async () => {
        const context = await createTestContext({
            identity: ADMIN,
            privateModel: true,
            withWorkflow: false
        });
        await savePublishingOverrides(context, LISTED_ROWS);
        const entry = await createAuthorEntry(context, { name: "Private" });

        expect(await publishAndReadMarker(context, entry)).toBe(false);
    });

    it("fails with the settings error when the settings read fails for a listed admin", async () => {
        const context = await createTestContext({
            identity: ADMIN,
            legacyPlugins: [
                (container: Container) => {
                    container.registerDecorator(FailingGetWorkflowSettingsDecorator);
                }
            ]
        });
        await savePublishingOverrides(context, LISTED_ROWS);
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await requestEntryReview(context, entry);

        settingsReads.failing = true;
        try {
            const failed = await publish(context, entry);

            expect(failed.isFail()).toBe(true);
            expect(failed.error.code).toBe("Workflows/Settings/Persistence");
        } finally {
            settingsReads.failing = false;
        }
        expect((await readEntry(context, entry.id)).status).toBe("draft");
    });

    it("refuses the override inside a workflow step run scope", async () => {
        const context = await createTestContext({ identity: ADMIN });
        await savePublishingOverrides(context, LISTED_ROWS);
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
