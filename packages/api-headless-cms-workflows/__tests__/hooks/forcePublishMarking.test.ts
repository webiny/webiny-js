import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Result } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { PublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/PublishEntry/index.js";
import { RepublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/RepublishEntry/index.js";
import { ListPublishedEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { ReviewSaver } from "@webiny/api-workflows/features/review/ReviewSaver/abstractions.js";
import { ReviewOverriddenEventHandler } from "@webiny/api-workflows/features/review/OverrideReview/index.js";
import { GetActiveTargetReviewUseCase } from "@webiny/api-workflows/features/review/GetActiveTargetReview/index.js";
import type { Review } from "@webiny/api-workflows/domain/review/Review.js";
import { ForcePublishMarkers } from "~/features/publishRule/ForcePublishMarkers/index.js";
import { createAuthorEntry } from "~tests/__helpers/entries.js";
import { expectOk } from "~tests/__helpers/entries.js";
import { getAuthorModel } from "~tests/__helpers/entries.js";
import { createTestContext } from "~tests/__helpers/testContext.js";
import { ADMIN } from "~tests/__helpers/identities.js";
import { captureLoggedErrors } from "~tests/__helpers/CapturingLogger.js";
import { loggedErrors } from "~tests/__helpers/CapturingLogger.js";
import { readEntry } from "~tests/__helpers/engine.js";
import { rejectEntryReview } from "~tests/__helpers/engine.js";
import { requestEntryReview } from "~tests/__helpers/engine.js";
import { savePublishingOverrides } from "~tests/__helpers/engine.js";

const LISTED_ROWS = [{ userId: ADMIN.id, app: "cms", targets: ["author"] }];

interface SaverFaults {
    fail: boolean;
    throwing: boolean;
}

const saverFaults: SaverFaults = { fail: false, throwing: false };

class FaultyReviewSaverImpl implements ReviewSaver.Interface {
    public constructor(private decoratee: ReviewSaver.Interface) {}

    public async save(review: Review): ReviewSaver.Return {
        if (saverFaults.throwing) {
            throw new Error("The saver crashed.");
        }
        if (saverFaults.fail) {
            return Result.fail(new Error("The save failed.") as never);
        }
        return this.decoratee.save(review);
    }
}

const FaultyReviewSaver = ReviewSaver.createDecorator({
    decorator: FaultyReviewSaverImpl,
    dependencies: []
});

class ThrowingOverriddenHandlerImpl implements ReviewOverriddenEventHandler.Interface {
    public async handle(): Promise<void> {
        throw new Error("A subscriber crashed.");
    }
}

const ThrowingOverriddenHandler = ReviewOverriddenEventHandler.createImplementation({
    implementation: ThrowingOverriddenHandlerImpl,
    dependencies: []
});

const createContext = (params: { privateModel?: boolean; throwingSubscriber?: boolean } = {}) => {
    return createTestContext({
        identity: ADMIN,
        privateModel: params.privateModel,
        withWorkflow: !params.privateModel,
        legacyPlugins: [
            captureLoggedErrors,
            (container: Container) => {
                container.registerDecorator(FaultyReviewSaver);
                if (params.throwingSubscriber) {
                    container.register(ThrowingOverriddenHandler);
                }
            }
        ]
    });
};

const publish = async (context: CmsContext, entry: CmsEntry) => {
    const model = await getAuthorModel(context);
    return context.container.resolve(PublishEntryUseCase).execute(model, entry.id);
};

const republish = async (context: CmsContext, entry: CmsEntry) => {
    const model = await getAuthorModel(context);
    return context.container.resolve(RepublishEntryUseCase).execute(model, entry.id);
};

const readReview = async (context: CmsContext, entry: CmsEntry) => {
    return expectOk(
        await context.container
            .resolve(GetActiveTargetReviewUseCase)
            .execute({ model: "cms.author", targetRevisionId: entry.id })
    );
};

beforeEach(() => {
    loggedErrors.length = 0;
    saverFaults.fail = false;
    saverFaults.throwing = false;
});

describe("marking force published reviews overridden", () => {
    it("marks an in-progress review overridden with who and when, still active", async () => {
        const context = await createContext();
        await savePublishingOverrides(context, LISTED_ROWS);
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await requestEntryReview(context, entry);

        expect((await publish(context, entry)).isOk()).toBe(true);

        const review = await readReview(context, entry);
        expect(review?.state).toBe("overridden");
        expect(review?.overriddenBy?.id).toBe(ADMIN.id);
        expect(typeof review?.overriddenOn).toBe("string");
        const stored = await readEntry(context, entry.id);
        expect(stored.status).toBe("published");
        expect((stored as any).system.workflow.reviewState).toBe("overridden");
    });

    it("marks a rejected review overridden", async () => {
        const context = await createContext();
        await savePublishingOverrides(context, LISTED_ROWS);
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await rejectEntryReview(context, await requestEntryReview(context, entry));

        expect((await publish(context, entry)).isOk()).toBe(true);

        expect((await readReview(context, entry))?.state).toBe("overridden");
    });

    it("publishes without a review and creates none", async () => {
        const context = await createContext();
        await savePublishingOverrides(context, LISTED_ROWS);
        const entry = await createAuthorEntry(context, { name: "Ann" });

        expect((await publish(context, entry)).isOk()).toBe(true);

        expect(await readReview(context, entry)).toBeNull();
    });

    it("marks on republish of an unpublished in-review revision", async () => {
        const context = await createContext();
        await savePublishingOverrides(context, LISTED_ROWS);
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await requestEntryReview(context, entry);

        expect((await republish(context, entry)).isOk()).toBe(true);

        expect((await readReview(context, entry))?.state).toBe("overridden");
    });

    it("ignores private models (pages) even with a marker", async () => {
        const context = await createContext({ privateModel: true });
        const entry = await createAuthorEntry(context, { name: "Ann" });
        const markers = context.container.resolve(ForcePublishMarkers);

        const result = await markers.run(async () => {
            markers.mark({ namespace: "cms.author", revisionId: entry.id });
            return publish(context, entry);
        });

        expect(result.isOk()).toBe(true);
        expect(loggedErrors).toEqual([]);
        expect(await readReview(context, entry)).toBeNull();
    });

    it("logs and still succeeds when the review save or sync fails", async () => {
        const context = await createContext();
        await savePublishingOverrides(context, LISTED_ROWS);
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await requestEntryReview(context, entry);
        saverFaults.fail = true;

        const result = await publish(context, entry);

        expect(result.isOk()).toBe(true);
        expect((await readEntry(context, entry.id)).status).toBe("published");
        expect(loggedErrors).toHaveLength(1);
    });

    it("logs and still succeeds when a fact subscriber throws", async () => {
        const context = await createContext({ throwingSubscriber: true });
        await savePublishingOverrides(context, LISTED_ROWS);
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await requestEntryReview(context, entry);

        const result = await publish(context, entry);

        expect(result.isOk()).toBe(true);
        expect((await readEntry(context, entry.id)).status).toBe("published");
        expect(loggedErrors).toHaveLength(1);
    });

    it("carries reviewState overridden on the published record in lists", async () => {
        const context = await createContext();
        await savePublishingOverrides(context, LISTED_ROWS);
        const entry = await createAuthorEntry(context, { name: "Ann" });
        await requestEntryReview(context, entry);
        await publish(context, entry);

        const model = await getAuthorModel(context);
        const list = expectOk(
            await context.container.resolve(ListPublishedEntriesUseCase).execute(model, {
                where: { system: { workflow: { reviewState: "overridden" } } }
            })
        );

        expect(list.entries.map(item => item.id)).toEqual([entry.id]);
    });
});
