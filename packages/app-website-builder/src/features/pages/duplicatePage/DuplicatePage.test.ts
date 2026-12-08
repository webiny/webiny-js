import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { WbPageStatus } from "~/constants.js";
import { Page } from "~/domain/Page/index.js";
import { pageListCache } from "~/domain/Page/index.js";
import { metaRepositoryFactory } from "@webiny/app-utils";
import { DuplicatePageUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DuplicatePageGateway as GatewayAbstraction } from "./abstractions.js";
import { DuplicatePageUseCase } from "./DuplicatePageUseCase.js";
import { DuplicatePageRepository } from "./DuplicatePageRepository.js";
import { DuplicatePageGateway } from "./DuplicatePageGateway.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { PageListCache } from "~/features/pages/shared/abstractions.js";
import { WbPageMetaRepository } from "~/features/pages/shared/abstractions.js";

describe("DuplicatePage", () => {
    const gateway = {
        execute: vi.fn().mockResolvedValue({
            id: "page-1-duplicated#0001",
            entryId: "page-1-duplicated",
            status: WbPageStatus.Draft,
            location: {
                folderId: "folder-1"
            },
            properties: {
                title: "Page 1"
            },
            metadata: {
                data: "data-1"
            },
            elements: {
                element1: "element"
            },
            bindings: {
                data: "any-data"
            }
        })
    };

    const pagesCache = pageListCache;

    beforeEach(() => {
        pagesCache.clear();
        pagesCache.addItems([
            Page.create({
                id: "page-1#0001",
                entryId: "page-1",
                status: WbPageStatus.Draft,
                location: {
                    folderId: "folder-1"
                },
                properties: {
                    title: "Page 1"
                },
                metadata: {
                    data: "data-1"
                },
                elements: {
                    element1: "element"
                },
                bindings: {
                    data: "any-data"
                }
            })
        ]);
    });

    it("should be able to duplicate a page", async () => {
        const container = new Container();
        container.registerInstance(PageListCache, pagesCache);
        container.registerInstance(
            WbPageMetaRepository,
            metaRepositoryFactory.getRepository("WbPageTest")
        );
        container.registerInstance(GatewayAbstraction, gateway);
        container.register(DuplicatePageRepository).inSingletonScope();
        container.register(DuplicatePageUseCase);

        const duplicatePage = container.resolve(UseCaseAbstraction);

        expect(pagesCache.hasItems()).toBeTrue();
        expect(pagesCache.count()).toBe(1);
        const item = pagesCache.getItem(page => page.id === "page-1#0001");
        expect(item?.id).toEqual("page-1#0001");

        const result = await duplicatePage.execute({
            id: "page-1#0001"
        });

        expect(result.isOk()).toBeTrue();
        expect(result.value.id).toEqual("page-1-duplicated#0001");

        expect(gateway.execute).toHaveBeenCalledTimes(1);
        expect(gateway.execute).toHaveBeenLastCalledWith("page-1#0001");

        expect(pagesCache.hasItems()).toBeTrue();
        expect(pagesCache.count()).toBe(2);

        const duplicatedItem = pagesCache.getItem(page => page.entryId === "page-1-duplicated");

        expect(duplicatedItem).toBeDefined();
        expect(duplicatedItem?.id).toEqual("page-1-duplicated#0001");
        expect(duplicatedItem?.entryId).toEqual("page-1-duplicated");
        expect(duplicatedItem?.location).toEqual({
            folderId: "folder-1"
        });
        expect(duplicatedItem?.properties).toEqual({
            title: "Page 1"
        });
        expect(duplicatedItem?.elements).toEqual({
            element1: "element"
        });
        expect(duplicatedItem?.bindings).toEqual({
            data: "any-data"
        });
    });

    it("fails with the API's error and adds nothing to the cache", async () => {
        const container = new Container();
        container.registerInstance(PageListCache, pagesCache);
        container.registerInstance(
            WbPageMetaRepository,
            metaRepositoryFactory.getRepository("WbPageTest")
        );
        container.registerInstance(MainGraphQLClient, {
            execute: vi.fn().mockResolvedValue({
                websiteBuilder: {
                    duplicatePage: {
                        data: null,
                        error: {
                            code: "WebsiteBuilder/Page/ValidationError",
                            message: "Path already taken.",
                            data: { path: "/about" }
                        }
                    }
                }
            })
        });
        container.register(DuplicatePageGateway).inSingletonScope();
        container.register(DuplicatePageRepository).inSingletonScope();
        container.register(DuplicatePageUseCase);

        const result = await container.resolve(UseCaseAbstraction).execute({ id: "page-1#0001" });

        expect(result.isFail()).toBeTrue();
        const error = result.error!;
        expect(error.is("WebsiteBuilder/Page/ValidationError")).toBeTrue();
        expect(error.message).toBe("Path already taken.");
        expect(error.data).toEqual({ path: "/about" });
        expect(pagesCache.count()).toBe(1);
    });

    it("fails with PageNotFoundError when the API returns no page", async () => {
        const container = new Container();
        container.registerInstance(PageListCache, pagesCache);
        container.registerInstance(
            WbPageMetaRepository,
            metaRepositoryFactory.getRepository("WbPageTest")
        );
        container.registerInstance(GatewayAbstraction, { execute: vi.fn(async () => null) });
        container.register(DuplicatePageRepository).inSingletonScope();
        container.register(DuplicatePageUseCase);

        const result = await container.resolve(UseCaseAbstraction).execute({ id: "page-1#0001" });

        expect(result.isFail()).toBeTrue();
        expect(result.error!.is("WebsiteBuilder/Page/NotFound")).toBeTrue();
    });
});
