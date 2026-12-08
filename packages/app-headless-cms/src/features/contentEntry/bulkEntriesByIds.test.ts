import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { EventPublisher } from "@webiny/app/features/eventPublisher/index.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsModel } from "~/types.js";
import { ContentEntriesCacheProvider } from "./abstractions.js";
import { ContentEntriesCacheProvider as CacheProviderImpl } from "./ContentEntriesCacheProvider.js";
import { PublishEntryGateway } from "./publishEntry/abstractions.js";
import { PublishEntryUseCase } from "./publishEntry/abstractions.js";
import { PublishEntryRepository } from "./publishEntry/PublishEntryRepository.js";
import { UnpublishEntryGateway } from "./unpublishEntry/abstractions.js";
import { UnpublishEntryRepository } from "./unpublishEntry/UnpublishEntryRepository.js";
import { DeleteEntryGateway } from "./deleteEntry/abstractions.js";
import { DeleteEntryRepository } from "./deleteEntry/DeleteEntryRepository.js";
import { MoveEntryGateway } from "./moveEntry/abstractions.js";
import { MoveEntryRepository } from "./moveEntry/MoveEntryRepository.js";
import { BulkPublishEntriesByIdsFeature } from "./bulkPublishEntriesByIds/feature.js";
import { BulkUnpublishEntriesByIdsFeature } from "./bulkUnpublishEntriesByIds/feature.js";
import { BulkDeleteEntriesByIdsFeature } from "./bulkDeleteEntriesByIds/feature.js";
import { BulkMoveEntriesByIdsFeature } from "./bulkMoveEntriesByIds/feature.js";

const model = { modelId: "article", singularApiName: "Article", fields: [] } as unknown as CmsModel;

const entry = (entryId: string, status = "draft") =>
    ({
        id: `${entryId}#0001`,
        entryId,
        meta: { title: `Title ${entryId}`, status }
    }) as unknown as CmsContentEntry;

const issues = [{ fieldId: "title", error: "Value is required." }];

function rejection() {
    return new GatewayError({
        code: "VALIDATION_FAILED",
        message: "Validation failed.",
        data: { issues }
    });
}

/*
 * The real bulk use cases and single-entry repositories, with only the gateways mocked. Revision
 * ids and entry ids listed in `failing` are rejected by the API. Every gateway call takes a tick,
 * so the test can see how many run at once.
 */
function setup(failing: string[] = []) {
    let inFlight = 0;
    let maxInFlight = 0;
    const call = async <T>(id: string, value: T): Promise<T> => {
        inFlight++;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise(resolve => setTimeout(resolve, 1));
        inFlight--;
        if (failing.includes(id)) {
            throw rejection();
        }
        return value;
    };

    const gateways = {
        publish: {
            execute: vi.fn(async ({ revisionId }: { revisionId: string }) =>
                call(revisionId, entry(revisionId.split("#")[0], "published"))
            )
        },
        unpublish: {
            execute: vi.fn(async ({ revisionId }: { revisionId: string }) =>
                call(revisionId, entry(revisionId.split("#")[0], "unpublished"))
            )
        },
        delete: { execute: vi.fn(async ({ id }: { id: string }) => call(id, undefined)) },
        move: {
            execute: vi.fn(async ({ id }: { id: string; folderId: string }) => call(id, undefined))
        }
    };
    const publishEvent = vi.fn(async () => undefined);
    const singlePublish = { execute: vi.fn() };

    const container = new Container();
    container.registerInstance(EventPublisher, {
        publish: publishEvent
    } as unknown as EventPublisher.Interface);
    container.register(CacheProviderImpl).inSingletonScope();
    container.registerInstance(PublishEntryGateway, gateways.publish);
    container.registerInstance(UnpublishEntryGateway, gateways.unpublish);
    container.registerInstance(DeleteEntryGateway, gateways.delete);
    container.registerInstance(MoveEntryGateway, gateways.move);
    container.register(PublishEntryRepository).inSingletonScope();
    container.register(UnpublishEntryRepository).inSingletonScope();
    container.register(DeleteEntryRepository).inSingletonScope();
    container.register(MoveEntryRepository).inSingletonScope();
    // Registered to show the bulk run never goes through the single-entry use case.
    container.registerInstance(PublishEntryUseCase, singlePublish);
    BulkPublishEntriesByIdsFeature.register(container);
    BulkUnpublishEntriesByIdsFeature.register(container);
    BulkDeleteEntriesByIdsFeature.register(container);
    BulkMoveEntriesByIdsFeature.register(container);

    const cache = container.resolve(ContentEntriesCacheProvider).get(model.modelId);

    return {
        gateways,
        publishEvent,
        singlePublish,
        cache,
        maxInFlight: () => maxInFlight,
        publish: BulkPublishEntriesByIdsFeature.resolve(container).useCase,
        unpublish: BulkUnpublishEntriesByIdsFeature.resolve(container).useCase,
        trash: BulkDeleteEntriesByIdsFeature.resolve(container).useCase,
        move: BulkMoveEntriesByIdsFeature.resolve(container).useCase
    };
}

describe("BulkPublishEntriesByIdsUseCase", () => {
    it("publishes every entry, keeps the order of the ids and reports a failed entry with its error", async () => {
        const { publish, gateways, cache, singlePublish } = setup(["e2#0001"]);

        const outcome = await publish.execute({
            model,
            ids: ["e1#0001", "e2#0001", "e3#0001"]
        });

        expect(outcome.isOk()).toBe(true);
        const items = outcome.value;
        expect(items.map(item => item.id)).toEqual(["e1#0001", "e2#0001", "e3#0001"]);
        expect(items[0].result.value?.meta.status).toBe("published");
        expect(items[2].result.isOk()).toBe(true);

        // One entry failing doesn't stop the others; its error keeps the API's code and data.
        const failed = items[1].result;
        expect(failed.isFail()).toBe(true);
        expect(failed.error?.code).toBe("VALIDATION_FAILED");
        expect(failed.error?.message).toBe("Validation failed.");
        expect(failed.error?.data).toEqual({ issues });

        expect(gateways.publish.execute).toHaveBeenCalledTimes(3);
        expect(gateways.publish.execute).toHaveBeenCalledWith({ model, revisionId: "e1#0001" });
        expect(singlePublish.execute).not.toHaveBeenCalled();

        // The published entries are in the list cache, the failed one is not.
        expect(
            cache
                .getItems()
                .map(item => item.id)
                .sort()
        ).toEqual(["e1#0001", "e3#0001"]);
    });

    it("runs at most 10 entries at once", async () => {
        const { publish, gateways, maxInFlight } = setup();
        const ids = Array.from({ length: 25 }, (_, i) => `e${i}#0001`);

        const outcome = await publish.execute({ model, ids });

        expect(outcome.value).toHaveLength(25);
        expect(gateways.publish.execute).toHaveBeenCalledTimes(25);
        expect(maxInFlight()).toBe(10);
    });
});

describe("BulkUnpublishEntriesByIdsUseCase", () => {
    it("unpublishes every entry and reports a failed entry with its error", async () => {
        const { unpublish, gateways } = setup(["e1#0001"]);

        const outcome = await unpublish.execute({ model, ids: ["e1#0001", "e2#0001"] });

        const [first, second] = outcome.value;
        expect(first.result.error?.code).toBe("VALIDATION_FAILED");
        expect(second.result.value?.meta.status).toBe("unpublished");
        expect(gateways.unpublish.execute).toHaveBeenCalledWith({ model, revisionId: "e2#0001" });
    });
});

describe("BulkDeleteEntriesByIdsUseCase", () => {
    it("moves every entry to the trash by its entry id and removes it from the list cache", async () => {
        const { trash, gateways, cache, publishEvent } = setup(["e2"]);
        cache.addItems([entry("e1"), entry("e2"), entry("e3")]);

        const outcome = await trash.execute({ model, ids: ["e1", "e2", "e3"] });

        const items = outcome.value;
        expect(items.map(item => item.result.isOk())).toEqual([true, false, true]);
        expect(items[1].result.error?.code).toBe("VALIDATION_FAILED");
        expect(gateways.delete.execute).toHaveBeenCalledWith({ model, id: "e1" });
        expect(cache.getItems().map(item => item.entryId)).toEqual(["e2"]);
        // The repository's own after-delete event still runs, once per trashed entry.
        expect(publishEvent).toHaveBeenCalledTimes(2);
    });
});

describe("BulkMoveEntriesByIdsUseCase", () => {
    it("moves every entry to the folder", async () => {
        const { move, gateways } = setup(["e2#0001"]);

        const outcome = await move.execute({
            model,
            ids: ["e1#0001", "e2#0001"],
            folderId: "folder-1"
        });

        expect(outcome.value.map(item => item.result.isOk())).toEqual([true, false]);
        expect(gateways.move.execute).toHaveBeenCalledWith({
            model,
            id: "e1#0001",
            folderId: "folder-1"
        });
    });
});
