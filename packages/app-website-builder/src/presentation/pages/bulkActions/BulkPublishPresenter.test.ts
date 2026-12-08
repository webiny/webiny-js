import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { ListCache } from "@webiny/app-admin/features/listCache/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { Page } from "~/domain/Page/Page.js";
import { pageRevisionsCacheFactory } from "~/domain/PageRevision/index.js";
import { WbPageStatus } from "~/constants.js";
import { PublishPageGateway } from "~/features/pages/publishPage/abstractions.js";
import { PublishPageRepository } from "~/features/pages/publishPage/PublishPageRepository.js";
import { BulkPublishPagesByIdsUseCase } from "~/features/pages/bulkPublishPagesByIds/abstractions.js";
import { BulkPublishPagesByIdsUseCase as BulkPublishPagesByIdsUseCaseImpl } from "~/features/pages/bulkPublishPagesByIds/BulkPublishPagesByIdsUseCase.js";
import { FullPageCache } from "~/features/pages/shared/abstractions.js";
import { PageListCache } from "~/features/pages/shared/abstractions.js";
import { PageRevisionsCache } from "~/features/pages/shared/abstractions.js";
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
 * Runs the real bulk publish use case and repository, with only the gateway mocked. A page id listed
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

    container.registerInstance(PageListCache, new ListCache<Page>("entryId"));
    container.registerInstance(FullPageCache, new ListCache<Page>("id"));
    container.registerInstance(PageRevisionsCache, pageRevisionsCacheFactory.getCache());
    container.registerInstance(PublishPageGateway, gateway);
    container.register(PublishPageRepository).inSingletonScope();
    container.register(BulkPublishPagesByIdsUseCaseImpl);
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

    it("shows every page as failed with the error when the whole run fails", async () => {
        const failure = new DomainError({
            code: "WebsiteBuilder/Page/NotAuthorized",
            message: "Not authorized!"
        });
        const container = new Container();
        container.registerInstance(BulkPublishPagesByIdsUseCase, {
            execute: vi.fn(async () => Result.fail(failure))
        });
        container.register(BulkPublishPresenter);
        const presenter = container.resolve(Abstraction);

        await presenter.execute([page("p1"), page("p2")]);

        expect(presenter.vm.results).toEqual([
            {
                id: "p1#0001",
                title: "Title p1",
                status: "failure",
                message: "Not authorized!",
                error: failure
            },
            {
                id: "p2#0001",
                title: "Title p2",
                status: "failure",
                message: "Not authorized!",
                error: failure
            }
        ]);
    });
});
