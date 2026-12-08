import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { EventPublisher } from "@webiny/app/features/eventPublisher/index.js";
import { ListCache } from "@webiny/app-admin/features/listCache/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { WbPageStatus } from "~/constants.js";
import { Page } from "~/domain/Page/Page.js";
import { PageNotFoundError } from "~/domain/Page/errors.js";
import { pageRevisionsCacheFactory } from "~/domain/PageRevision/index.js";
import { FullPageCache } from "~/features/pages/shared/abstractions.js";
import { PageListCache } from "~/features/pages/shared/abstractions.js";
import { PageRevisionsCache } from "~/features/pages/shared/abstractions.js";
import { PublishPageUseCase as UseCaseAbstraction } from "./abstractions.js";
import { PublishPageUseCase } from "./PublishPageUseCase.js";
import { PublishPageRepository } from "./PublishPageRepository.js";
import { PublishPageGateway } from "./PublishPageGateway.js";

const PAGE_ID = "page-1#0001";

// An error a backend extension's `PageBeforePublishEventHandler` throws.
const issues = [
    {
        validatorId: "forthQuote",
        code: "FORTH_QUOTE_NOT_READY",
        title: "Forth Quote",
        message: "Forth Quote is not ready to publish.",
        details: ["Please select a Plan."],
        context: { elementId: "element-1", componentName: "Custom/PlanCalculator" }
    }
];

type Answer = { publishPage?: Record<string, unknown>; error?: unknown };

/*
 * Runs the real gateway, repository and use case. Only the GraphQL client is mocked: it answers
 * with the given `publishPage` envelope, or throws the given error.
 */
function setup(answer: Answer) {
    const client: MainGraphQLClient.Interface = {
        execute: async () => {
            if (answer.error) {
                throw answer.error;
            }
            return { websiteBuilder: { publishPage: answer.publishPage } } as any;
        }
    };

    const listCache = new ListCache<Page>("entryId");
    listCache.addItems([
        Page.create({ id: PAGE_ID, entryId: "page-1", status: WbPageStatus.Draft })
    ]);

    const container = new Container();

    container.registerInstance(EventPublisher, { publish: async () => {} });
    container.registerInstance(MainGraphQLClient, client);
    container.registerInstance(PageListCache, listCache);
    container.registerInstance(FullPageCache, new ListCache<Page>("id"));
    container.registerInstance(PageRevisionsCache, pageRevisionsCacheFactory.getCache());
    container.register(PublishPageGateway).inSingletonScope();
    container.register(PublishPageRepository).inSingletonScope();
    container.register(PublishPageUseCase);

    return { listCache, publishPage: container.resolve(UseCaseAbstraction) };
}

describe("PublishPage errors", () => {
    it("fails with the API's code, message and every issue when a backend extension rejects the publish", async () => {
        const { publishPage, listCache } = setup({
            publishPage: {
                data: null,
                error: {
                    code: "PUBLISH_VALIDATION_FAILED",
                    message: "Publish validation failed.",
                    data: { issues }
                }
            }
        });

        const result = await publishPage.execute({ id: PAGE_ID });

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.code).toBe("PUBLISH_VALIDATION_FAILED");
        expect(result.error.message).toBe("Publish validation failed.");
        expect(result.error.data).toEqual({ issues });
        expect(result.error.is("PUBLISH_VALIDATION_FAILED")).toBe(true);
        expect(result.error.is("WebsiteBuilder/Page/NotFound")).toBe(false);

        // Nothing was published, so the cached page is unchanged.
        expect(listCache.getItem(page => page.id === PAGE_ID)?.status).toBe(WbPageStatus.Draft);
    });

    it("fails with the default gateway code and the original message when the client fails", async () => {
        const { publishPage } = setup({ error: new Error("Network error: Failed to fetch") });

        const result = await publishPage.execute({ id: PAGE_ID });

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe(DomainError.DEFAULT_CODE);
        expect(result.error.message).toBe("Network error: Failed to fetch");
    });

    it("fails with PageNotFoundError when the API returns no page and no error", async () => {
        const { publishPage } = setup({ publishPage: { data: null, error: null } });

        const result = await publishPage.execute({ id: PAGE_ID });

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(PageNotFoundError);
        expect(result.error.is("WebsiteBuilder/Page/NotFound")).toBe(true);
        if (result.error.is("WebsiteBuilder/Page/NotFound")) {
            expect(result.error.data.id).toBe(PAGE_ID);
        }
    });

    it("returns the published page when the API publishes it", async () => {
        const { publishPage, listCache } = setup({
            publishPage: {
                data: { id: PAGE_ID, entryId: "page-1", status: WbPageStatus.Published },
                error: null
            }
        });

        const result = await publishPage.execute({ id: PAGE_ID });

        expect(result.isOk()).toBe(true);
        expect(result.value.status).toBe(WbPageStatus.Published);
        expect(listCache.getItem(page => page.id === PAGE_ID)?.status).toBe(WbPageStatus.Published);
    });
});
