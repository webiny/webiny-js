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
import { DeletePageUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DeletePageGateway as GatewayAbstraction } from "./abstractions.js";
import { DeletePageUseCase } from "./DeletePageUseCase.js";
import { DeletePageRepository } from "./DeletePageRepository.js";
import { DeletePageGateway } from "./DeletePageGateway.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { PageListCache } from "~/features/pages/shared/abstractions.js";
import { WbPageMetaRepository } from "~/features/pages/shared/abstractions.js";

describe("DeletePage", () => {
    const gateway = {
        execute: vi.fn().mockResolvedValue(true)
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
                    title: "Page 1"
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

    it("should be able to delete a page", async () => {
        const container = new Container();
        container.registerInstance(PageListCache, pagesCache);
        container.registerInstance(
            WbPageMetaRepository,
            metaRepositoryFactory.getRepository("WbPageTest")
        );
        container.registerInstance(GatewayAbstraction, gateway);
        container.register(DeletePageRepository).inSingletonScope();
        container.register(DeletePageUseCase);

        const deletePage = container.resolve(UseCaseAbstraction);

        expect(pagesCache.hasItems()).toBeTrue();
        const item = pagesCache.getItem(page => page.id === "page-1#0001");
        expect(item?.id).toEqual("page-1#0001");

        const result = await deletePage.execute({
            id: "page-1#0001",
            permanently: true
        });

        expect(result.isOk()).toBeTrue();
        expect(gateway.execute).toHaveBeenCalledTimes(1);
        expect(pagesCache.hasItems()).toBeFalse();
    });

    it("fails with the gateway's error and keeps the page in the cache", async () => {
        const container = new Container();
        container.registerInstance(PageListCache, pagesCache);
        container.registerInstance(
            WbPageMetaRepository,
            metaRepositoryFactory.getRepository("WbPageTest")
        );
        container.registerInstance(MainGraphQLClient, {
            execute: vi.fn().mockResolvedValue({
                websiteBuilder: {
                    deletePage: {
                        data: null,
                        error: {
                            code: "WebsiteBuilder/Page/NotAuthorized",
                            message: "Not authorized!",
                            data: { reason: "own" }
                        }
                    }
                }
            })
        });
        container.register(DeletePageGateway).inSingletonScope();
        container.register(DeletePageRepository).inSingletonScope();
        container.register(DeletePageUseCase);

        const result = await container
            .resolve(UseCaseAbstraction)
            .execute({ id: "page-1#0001", permanently: false });

        expect(result.isFail()).toBeTrue();
        const error = result.error!;
        expect(error.is("WebsiteBuilder/Page/NotAuthorized")).toBeTrue();
        expect(error.message).toBe("Not authorized!");
        expect(error.data).toEqual({ reason: "own" });
        expect(pagesCache.getItem(page => page.id === "page-1#0001")).toBeDefined();
    });
});
