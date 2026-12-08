import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { ListCache } from "@webiny/app-admin/features/listCache/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { Page } from "~/domain/Page/Page.js";
import { PageNotFoundError } from "~/domain/Page/errors.js";
import { pageRevisionsCacheFactory } from "~/domain/PageRevision/index.js";
import { FullPageCache } from "~/features/pages/shared/abstractions.js";
import { PageListCache } from "~/features/pages/shared/abstractions.js";
import { PageRevisionsCache } from "~/features/pages/shared/abstractions.js";
import { GetPageUseCase as GetPageAbstraction } from "./getPage/abstractions.js";
import { GetPageUseCase } from "./getPage/GetPageUseCase.js";
import { GetPageRepository } from "./getPage/GetPageRepository.js";
import { GetPageGateway } from "./getPage/GetPageGateway.js";
import { CreatePageUseCase as CreatePageAbstraction } from "./createPage/abstractions.js";
import { CreatePageUseCase } from "./createPage/CreatePageUseCase.js";
import { CreatePageRepository } from "./createPage/CreatePageRepository.js";
import { CreatePageGateway } from "./createPage/CreatePageGateway.js";
import { UpdatePageUseCase as UpdatePageAbstraction } from "./updatePage/abstractions.js";
import { UpdatePageUseCase } from "./updatePage/UpdatePageUseCase.js";
import { UpdatePageRepository } from "./updatePage/UpdatePageRepository.js";
import { UpdatePageGateway } from "./updatePage/UpdatePageGateway.js";
import { CreatePageRevisionFromUseCase as CreateRevisionAbstraction } from "./createPageRevisionFrom/abstractions.js";
import { CreatePageRevisionFromUseCase } from "./createPageRevisionFrom/CreatePageRevisionFromUseCase.js";
import { CreatePageRevisionFromRepository } from "./createPageRevisionFrom/CreatePageRevisionFromRepository.js";
import { CreatePageRevisionFromGateway } from "./createPageRevisionFrom/CreatePageRevisionFromGateway.js";
import { GetPageRevisionsUseCase as GetRevisionsAbstraction } from "./getPageRevisions/abstractions.js";
import { GetPageRevisionsUseCase } from "./getPageRevisions/GetPageRevisionsUseCase.js";
import { GetPageRevisionsRepository } from "./getPageRevisions/GetPageRevisionsRepository.js";
import { GetPageRevisionsGateway } from "./getPageRevisions/GetPageRevisionsGateway.js";
import { TranslatePageUseCase as TranslatePageAbstraction } from "./translatePage/abstractions.js";
import { TranslatePageUseCase } from "./translatePage/TranslatePageUseCase.js";
import { TranslatePageRepository } from "./translatePage/TranslatePageRepository.js";
import { TranslatePageGateway } from "./translatePage/TranslatePageGateway.js";
import { UpdatePageRevisionDescriptionUseCase as UpdateDescriptionAbstraction } from "./updatePageRevisionDescription/abstractions.js";
import { UpdatePageRevisionDescriptionUseCase } from "./updatePageRevisionDescription/UpdatePageRevisionDescriptionUseCase.js";
import { UpdatePageRevisionDescriptionRepository } from "./updatePageRevisionDescription/UpdatePageRevisionDescriptionRepository.js";
import { UpdatePageRevisionDescriptionGateway } from "./updatePageRevisionDescription/UpdatePageRevisionDescriptionGateway.js";

const PAGE_ID = "page-1#0001";

type Answer = { envelope?: Record<string, unknown>; error?: unknown };

/*
 * Registers the real gateways, repositories and use cases. Only the GraphQL client is mocked: it
 * answers every operation with the given envelope, or throws the given error.
 */
function setup(answer: Answer) {
    const client: MainGraphQLClient.Interface = {
        execute: async () => {
            if (answer.error) {
                throw answer.error;
            }
            // Each gateway reads its own operation; all of them get the same envelope.
            return {
                websiteBuilder: new Proxy({}, { get: () => answer.envelope })
            } as any;
        }
    };

    const listCache = new ListCache<Page>("entryId");
    const fullCache = new ListCache<Page>("id");

    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.registerInstance(PageListCache, listCache);
    container.registerInstance(FullPageCache, fullCache);
    container.registerInstance(PageRevisionsCache, pageRevisionsCacheFactory.getCache());

    container.register(GetPageGateway).inSingletonScope();
    container.register(GetPageRepository).inSingletonScope();
    container.register(GetPageUseCase);
    container.register(CreatePageGateway).inSingletonScope();
    container.register(CreatePageRepository).inSingletonScope();
    container.register(CreatePageUseCase);
    container.register(UpdatePageGateway).inSingletonScope();
    container.register(UpdatePageRepository).inSingletonScope();
    container.register(UpdatePageUseCase);
    container.register(CreatePageRevisionFromGateway).inSingletonScope();
    container.register(CreatePageRevisionFromRepository).inSingletonScope();
    container.register(CreatePageRevisionFromUseCase);
    container.register(GetPageRevisionsGateway).inSingletonScope();
    container.register(GetPageRevisionsRepository).inSingletonScope();
    container.register(GetPageRevisionsUseCase);
    container.register(TranslatePageGateway).inSingletonScope();
    container.register(TranslatePageRepository).inSingletonScope();
    container.register(TranslatePageUseCase);
    container.register(UpdatePageRevisionDescriptionGateway).inSingletonScope();
    container.register(UpdatePageRevisionDescriptionRepository).inSingletonScope();
    container.register(UpdatePageRevisionDescriptionUseCase);

    return {
        listCache,
        fullCache,
        run: {
            getPage: () => container.resolve(GetPageAbstraction).execute({ id: PAGE_ID }),
            createPage: () =>
                container
                    .resolve(CreatePageAbstraction)
                    .execute({ location: { folderId: "folder-1" } }),
            updatePage: () => container.resolve(UpdatePageAbstraction).execute({ id: PAGE_ID }),
            createPageRevisionFrom: () =>
                container.resolve(CreateRevisionAbstraction).execute({ id: PAGE_ID }),
            getPageRevisions: () =>
                container.resolve(GetRevisionsAbstraction).execute({ entryId: "page-1" }),
            translatePage: () =>
                container
                    .resolve(TranslatePageAbstraction)
                    .execute({ id: PAGE_ID, languageCode: "de", folderId: "folder-1" }),
            updatePageRevisionDescription: () =>
                container
                    .resolve(UpdateDescriptionAbstraction)
                    .execute({ id: PAGE_ID, revisionDescription: "Notes" })
        }
    };
}

const useCases = [
    "getPage",
    "createPage",
    "updatePage",
    "createPageRevisionFrom",
    "getPageRevisions",
    "translatePage",
    "updatePageRevisionDescription"
] as const;

describe("Website Builder page use case errors", () => {
    it.each(useCases)(
        "%s fails with the API's code, message and data when the API answers with an error",
        async name => {
            const { run, listCache, fullCache } = setup({
                envelope: {
                    data: null,
                    error: {
                        code: "WebsiteBuilder/Page/ValidationError",
                        message: "Path already exists.",
                        data: { path: "/about" }
                    }
                }
            });

            const result = await run[name]();

            expect(result.isFail()).toBe(true);
            if (!result.isFail()) {
                return;
            }
            expect(result.error).toBeInstanceOf(DomainError);
            expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
            expect(result.error.code).toBe("WebsiteBuilder/Page/ValidationError");
            expect(result.error.message).toBe("Path already exists.");
            expect(result.error.data).toEqual({ path: "/about" });
            expect(result.error.is("WebsiteBuilder/Page/ValidationError")).toBe(true);

            // Nothing changed, so nothing was cached.
            expect(listCache.hasItems()).toBe(false);
            expect(fullCache.hasItems()).toBe(false);
        }
    );

    it.each(useCases)(
        "%s fails with the default gateway code and the original message when the client fails",
        async name => {
            const { run } = setup({ error: new Error("Network error: Failed to fetch") });

            const result = await run[name]();

            expect(result.isFail()).toBe(true);
            if (!result.isFail()) {
                return;
            }
            expect(result.error.code).toBe(DomainError.DEFAULT_CODE);
            expect(result.error.message).toBe("Network error: Failed to fetch");
        }
    );

    it.each([
        "getPage",
        "updatePage",
        "createPageRevisionFrom",
        "getPageRevisions",
        "updatePageRevisionDescription"
    ] as const)(
        "%s fails with PageNotFoundError when the API returns nothing and no error",
        async name => {
            const { run } = setup({ envelope: { data: null, error: null } });

            const result = await run[name]();

            expect(result.isFail()).toBe(true);
            if (!result.isFail()) {
                return;
            }
            expect(result.error).toBeInstanceOf(PageNotFoundError);
            expect(result.error.is("WebsiteBuilder/Page/NotFound")).toBe(true);
        }
    );

    it.each(["createPage", "translatePage"] as const)(
        "%s fails with a gateway error when the API returns no page and no error",
        async name => {
            const { run } = setup({ envelope: { data: null, error: null } });

            const result = await run[name]();

            expect(result.isFail()).toBe(true);
            if (!result.isFail()) {
                return;
            }
            expect(result.error).toBeInstanceOf(DomainError);
            expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
            expect(result.error.code).toBe(DomainError.DEFAULT_CODE);
        }
    );

    it("getPage returns the page and caches it when the API returns it", async () => {
        const { run, fullCache } = setup({
            envelope: { data: { id: PAGE_ID, entryId: "page-1" }, error: null }
        });

        const result = await run.getPage();

        expect(result.isOk()).toBe(true);
        expect(result.value.id).toBe(PAGE_ID);
        expect(fullCache.getItem(page => page.id === PAGE_ID)).toBeDefined();
    });
});
