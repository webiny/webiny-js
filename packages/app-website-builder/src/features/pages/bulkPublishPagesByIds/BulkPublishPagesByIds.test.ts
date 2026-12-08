import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import type { DomainError } from "@webiny/feature/admin";
import { ListCache } from "@webiny/app-admin/features/listCache/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { EnvConfig } from "@webiny/app/features/envConfig/index.js";
import { EventPublisherFeature } from "@webiny/app/features/eventPublisher/index.js";
import { WbPageStatus } from "~/constants.js";
import { Page } from "~/domain/Page/Page.js";
import { pageRevisionsCacheFactory } from "~/domain/PageRevision/index.js";
import { FullPageCache } from "~/features/pages/shared/abstractions.js";
import { PageListCache } from "~/features/pages/shared/abstractions.js";
import { PageRevisionsCache } from "~/features/pages/shared/abstractions.js";
import { PagePublishErrorEventHandler } from "~/features/pages/publishPage/abstractions.js";
import { PublishPageGateway } from "~/features/pages/publishPage/abstractions.js";
import { PublishPageRepository } from "~/features/pages/publishPage/PublishPageRepository.js";
import { PublishPageUseCase } from "~/features/pages/publishPage/PublishPageUseCase.js";
import { BulkPublishPagesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { BulkPublishPagesByIdsUseCase } from "./BulkPublishPagesByIdsUseCase.js";

const issues = [
    {
        validatorId: "forthQuote",
        code: "FORTH_QUOTE_NOT_READY",
        title: "Forth Quote",
        message: "Forth Quote is not ready to publish.",
        details: ["Please select a Plan."],
        context: { componentName: "Custom/PlanCalculator" }
    }
];

const draft = (entryId: string) =>
    Page.create({
        id: `${entryId}#0001`,
        entryId,
        status: WbPageStatus.Draft,
        properties: { title: `Title ${entryId}` }
    });

/*
 * The real bulk use case and publish repository, with only the gateway mocked. Ids listed in
 * `failing` are rejected the way a backend `PageBeforePublishEventHandler` rejects them.
 * `PublishPageUseCase` and an extension's `PagePublishErrorEvent` handler are registered too,
 * to show the bulk run never reaches them.
 */
function setup(failing: string[] = []) {
    let inFlight = 0;
    let maxInFlight = 0;
    const gateway: PublishPageGateway.Interface = {
        execute: vi.fn(async (id: string) => {
            inFlight++;
            maxInFlight = Math.max(maxInFlight, inFlight);
            await new Promise(resolve => setTimeout(resolve, 1));
            inFlight--;
            if (failing.includes(id)) {
                throw new GatewayError({
                    code: "PUBLISH_VALIDATION_FAILED",
                    message: "Publish validation failed.",
                    data: { issues }
                });
            }
            const entryId = id.split("#")[0];
            return { ...draft(entryId), status: WbPageStatus.Published } as any;
        })
    };
    const handled = vi.fn();

    class ExtensionHandler implements PagePublishErrorEventHandler.Interface {
        async handle(event: PagePublishErrorEventHandler.Event) {
            handled(event);
        }
    }

    const listCache = new ListCache<Page>("entryId");
    const container = new Container();
    container.registerInstance(EnvConfig, { get: () => undefined } as any);
    EventPublisherFeature.register(container);
    container.registerInstance(PageListCache, listCache);
    container.registerInstance(FullPageCache, new ListCache<Page>("id"));
    container.registerInstance(PageRevisionsCache, pageRevisionsCacheFactory.getCache());
    container.registerInstance(PublishPageGateway, gateway);
    container.register(PublishPageRepository).inSingletonScope();
    container.register(PublishPageUseCase);
    container.register(
        PagePublishErrorEventHandler.createImplementation({
            implementation: ExtensionHandler,
            dependencies: []
        })
    );
    container.register(BulkPublishPagesByIdsUseCase);

    return {
        gateway,
        handled,
        listCache,
        maxInFlight: () => maxInFlight,
        useCase: container.resolve(UseCaseAbstraction)
    };
}

describe("BulkPublishPagesByIdsUseCase", () => {
    it("publishes every page, keeps going past a failed one, and returns one item per id in order", async () => {
        const { gateway, useCase } = setup(["p2#0001"]);

        const outcome = await useCase.execute({ ids: ["p1#0001", "p2#0001", "p3#0001"] });

        expect(outcome.isOk()).toBe(true);
        expect(gateway.execute).toHaveBeenCalledTimes(3);

        const [first, second, third] = outcome.value;
        expect(first.id).toBe("p1#0001");
        expect(first.result.value?.status).toBe(WbPageStatus.Published);
        expect(third.id).toBe("p3#0001");
        expect(third.result.isOk()).toBe(true);

        // The failed page keeps the API's code and data, and the gateway's error as its reason.
        expect(second.id).toBe("p2#0001");
        expect(second.result.isFail()).toBe(true);
        const error = second.result.error!;
        expect(error.is("PUBLISH_VALIDATION_FAILED")).toBe(true);
        expect(error.message).toBe("Publish validation failed.");
        expect(error.data).toEqual({ issues });
        expect((error as DomainError).reason).toBeInstanceOf(GatewayError);
    });

    it("does not publish PagePublishErrorEvent for a failed page", async () => {
        const { handled, useCase } = setup(["p1#0001", "p2#0001"]);

        const outcome = await useCase.execute({ ids: ["p1#0001", "p2#0001"] });

        expect(outcome.value.every(item => item.result.isFail())).toBe(true);
        expect(handled).not.toHaveBeenCalled();
    });

    it("updates the page list cache with each published page", async () => {
        const { listCache, useCase } = setup(["p2#0001"]);
        listCache.addItems([draft("p1"), draft("p2")]);

        await useCase.execute({ ids: ["p1#0001", "p2#0001"] });

        const statuses = listCache.getItems().map(item => [item.entryId, item.status]);
        expect(statuses).toEqual([
            ["p1", WbPageStatus.Published],
            ["p2", WbPageStatus.Draft]
        ]);
    });

    it("never has more than 10 pages in flight", async () => {
        const { gateway, maxInFlight, useCase } = setup();
        const ids = Array.from({ length: 25 }, (_, i) => `p${i}#0001`);

        const outcome = await useCase.execute({ ids });

        expect(gateway.execute).toHaveBeenCalledTimes(25);
        expect(maxInFlight()).toBe(10);
        expect(outcome.value.map(item => item.id)).toEqual(ids);
    });
});
