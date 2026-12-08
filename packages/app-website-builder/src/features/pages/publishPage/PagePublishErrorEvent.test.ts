import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { afterEach } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { ListCache } from "@webiny/app-admin/features/listCache/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { EnvConfig } from "@webiny/app/features/envConfig/index.js";
import { EventPublisherFeature } from "@webiny/app/features/eventPublisher/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { WbPageStatus } from "~/constants.js";
import { Page } from "~/domain/Page/Page.js";
import { pageRevisionsCacheFactory } from "~/domain/PageRevision/index.js";
import { FullPageCache } from "~/features/pages/shared/abstractions.js";
import { PageListCache } from "~/features/pages/shared/abstractions.js";
import { PageRevisionsCache } from "~/features/pages/shared/abstractions.js";
import { PublishPageUseCase as UseCaseAbstraction } from "./abstractions.js";
import { PublishPageUseCase } from "./PublishPageUseCase.js";
import { PublishPageRepository } from "./PublishPageRepository.js";
import { PublishPageGateway } from "./PublishPageGateway.js";
import { PagePublishErrorEventHandler } from "./abstractions.js";
import type { PagePublishErrorEvent } from "./events.js";

const PAGE_ID = "page-1#0001";

// What a backend `PageBeforePublishEventHandler` rejects the publish with (Boris's setup).
const issues = [
    {
        validatorId: "forthQuote",
        code: "FORTH_QUOTE_NOT_READY",
        title: "Forth Quote",
        message: "Forth Quote is not ready to publish.",
        details: ["Please select a Plan."],
        context: { elementId: "element-1", componentName: "Custom/PlanCalculator" }
    },
    {
        validatorId: "seo",
        code: "SEO_TITLE_MISSING",
        title: "SEO",
        message: "The page has no SEO title.",
        details: ["Add an SEO title."],
        context: {}
    }
];

const rejected = {
    data: null,
    error: {
        code: "PUBLISH_VALIDATION_FAILED",
        message: "Publish validation failed.",
        data: { issues }
    }
};

const published = {
    data: { id: PAGE_ID, entryId: "page-1", status: WbPageStatus.Published },
    error: null
};

/*
 * The real use case, repository, gateway and event publisher. Only the GraphQL client is mocked:
 * it answers with the given `publishPage` envelope. `onEvent` is an extension's handler.
 */
function setup(envelope: Record<string, unknown>, onEvent: (event: PagePublishErrorEvent) => void) {
    const client: MainGraphQLClient.Interface = {
        execute: async () => ({ websiteBuilder: { publishPage: envelope } }) as any
    };

    class ExtensionHandler implements PagePublishErrorEventHandler.Interface {
        async handle(event: PagePublishErrorEventHandler.Event) {
            onEvent(event);
        }
    }

    const container = new Container();
    container.registerInstance(EnvConfig, { get: () => undefined } as any);
    EventPublisherFeature.register(container);
    container.registerInstance(MainGraphQLClient, client);
    container.registerInstance(PageListCache, new ListCache<Page>("entryId"));
    container.registerInstance(FullPageCache, new ListCache<Page>("id"));
    container.registerInstance(PageRevisionsCache, pageRevisionsCacheFactory.getCache());
    container.register(PublishPageGateway).inSingletonScope();
    container.register(PublishPageRepository).inSingletonScope();
    container.register(PublishPageUseCase);
    container.register(
        PagePublishErrorEventHandler.createImplementation({
            implementation: ExtensionHandler,
            dependencies: []
        })
    );

    return container.resolve(UseCaseAbstraction);
}

describe("PagePublishErrorEvent", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("tells a handler which page failed, with every issue the backend sent", async () => {
        const events: PagePublishErrorEvent[] = [];
        const publishPage = setup(rejected, event => events.push(event));

        const result = await publishPage.execute({ id: PAGE_ID });

        expect(result.isFail()).toBe(true);
        expect(events).toHaveLength(1);

        const { id, error } = events[0].payload;
        expect(id).toBe(PAGE_ID);
        // The same error the use case returns, so the event adds nothing the `Result` lacks.
        expect(error).toBe(result.error);
        expect(error.is("PUBLISH_VALIDATION_FAILED")).toBe(true);
        expect(error.message).toBe("Publish validation failed.");
        expect(error.data).toEqual({ issues });
        expect((error as DomainError).reason).toBeInstanceOf(GatewayError);
    });

    it("logs a handler that throws and still returns the failed Result", async () => {
        const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
        const publishPage = setup(rejected, () => {
            throw new Error("The extension's dialog broke.");
        });

        const result = await publishPage.execute({ id: PAGE_ID });

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("PUBLISH_VALIDATION_FAILED");
        expect(result.error.data).toEqual({ issues });
        expect(consoleError).toHaveBeenCalledTimes(1);
        expect(consoleError.mock.calls[0][1]).toEqual(new Error("The extension's dialog broke."));
    });

    it("is not published when the page publishes", async () => {
        const events: PagePublishErrorEvent[] = [];
        const publishPage = setup(published, event => events.push(event));

        const result = await publishPage.execute({ id: PAGE_ID });

        expect(result.isOk()).toBe(true);
        expect(events).toHaveLength(0);
    });
});
