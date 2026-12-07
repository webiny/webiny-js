import { describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { EventPublisher } from "@webiny/app/features/eventPublisher/index.js";
import { ListCache } from "@webiny/app-admin/features/listCache/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { Page } from "~/domain/Page/Page.js";
import { pageRevisionsCacheFactory } from "~/domain/PageRevision/index.js";
import { WbPageStatus } from "~/constants.js";
import { PublishPageGateway } from "~/features/pages/publishPage/abstractions.js";
import { PublishPageUseCase } from "~/features/pages/publishPage/PublishPageUseCase.js";
import { PublishPageRepository } from "~/features/pages/publishPage/PublishPageRepository.js";
import {
    FullPageCache,
    PageListCache,
    PageRevisionsCache
} from "~/features/pages/shared/abstractions.js";
import { BulkPublishPresenter as Abstraction } from "./abstractions.js";
import { BulkPublishPresenter } from "./BulkPublishPresenter.js";

function page(entryId: string): Page {
    return Page.create({
        id: `${entryId}#0001`,
        entryId,
        status: WbPageStatus.Draft,
        properties: { title: `Title ${entryId}` }
    });
}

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

/*
 * Runs the real publish use case and repository, with only the gateway mocked. A page id listed
 * in `failing` makes the gateway throw what `unwrapGraphQLResponse` throws for an error envelope.
 */
function setup(failing: string[]) {
    const gateway: PublishPageGateway.Interface = {
        execute: vi.fn(async (id: string) => {
            if (failing.includes(id)) {
                throw new GatewayError({
                    code: "PUBLISH_VALIDATION_FAILED",
                    message: "Publish validation failed.",
                    data: { issues }
                });
            }
            return { ...page(id.split("#")[0]), status: WbPageStatus.Published } as any;
        })
    };

    const container = new Container();

    container.registerInstance(EventPublisher, { publish: async () => {} });
    container.registerInstance(PageListCache, new ListCache<Page>("entryId"));
    container.registerInstance(FullPageCache, new ListCache<Page>("id"));
    container.registerInstance(PageRevisionsCache, pageRevisionsCacheFactory.getCache());
    container.registerInstance(PublishPageGateway, gateway);
    container.register(PublishPageRepository).inSingletonScope();
    container.register(PublishPageUseCase);
    container.register(BulkPublishPresenter);

    return { gateway, presenter: container.resolve(Abstraction) };
}

describe("BulkPublishPresenter", () => {
    it("reports a page that fails to publish with its id and error, and publishes the rest", async () => {
        const { gateway, presenter } = setup(["p1#0001"]);

        await presenter.execute([page("p1"), page("p2")]);

        expect(gateway.execute).toHaveBeenCalledTimes(2);
        expect(presenter.vm.processing).toBe(false);

        const [failed, published] = presenter.vm.results;

        expect(failed).toMatchObject({
            id: "p1#0001",
            title: "Title p1",
            status: "failure",
            message: "Publish validation failed."
        });
        expect(failed.error?.code).toBe("PUBLISH_VALIDATION_FAILED");
        expect(failed.error?.data).toEqual({ issues });
        expect(failed.error?.is("PUBLISH_VALIDATION_FAILED")).toBe(true);

        expect(published).toMatchObject({
            id: "p2#0001",
            title: "Title p2",
            status: "success",
            message: "Page successfully published."
        });
        expect(published.error).toBeUndefined();
    });
});
