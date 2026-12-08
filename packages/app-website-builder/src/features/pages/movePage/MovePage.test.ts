import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { WbPageStatus } from "~/constants.js";
import { Page } from "~/domain/Page/index.js";
import { pageListCache } from "~/domain/Page/index.js";
import { MovePageUseCase as UseCaseAbstraction } from "./abstractions.js";
import { MovePageGateway as GatewayAbstraction } from "./abstractions.js";
import { MovePageUseCase } from "./MovePageUseCase.js";
import { MovePageRepository } from "./MovePageRepository.js";
import { MovePageGateway } from "./MovePageGateway.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { PageListCache } from "~/features/pages/shared/abstractions.js";

describe("MovePage", () => {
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
                    metadata: "data-1"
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

    it("should be able to move a page", async () => {
        const container = new Container();
        container.registerInstance(PageListCache, pagesCache);
        container.registerInstance(GatewayAbstraction, gateway);
        container.register(MovePageRepository).inSingletonScope();
        container.register(MovePageUseCase);

        const movePage = container.resolve(UseCaseAbstraction);

        expect(pagesCache.hasItems()).toBeTrue();
        const item = pagesCache.getItem(page => page.id === "page-1#0001");
        expect(item?.id).toEqual("page-1#0001");

        const result = await movePage.execute({
            id: "page-1#0001",
            folderId: "folder-2"
        });

        expect(result.isOk()).toBeTrue();

        expect(gateway.execute).toHaveBeenCalledTimes(1);
        expect(gateway.execute).toHaveBeenLastCalledWith("page-1#0001", "folder-2");

        expect(pagesCache.hasItems()).toBeTrue();
        const movedItem = pagesCache.getItem(page => page.entryId === "page-1");

        expect(movedItem?.id).toEqual("page-1#0001");
        expect(movedItem?.location?.folderId).toEqual("folder-2");
    });

    it("fails with the API's error and leaves the page in its folder", async () => {
        const container = new Container();
        container.registerInstance(PageListCache, pagesCache);
        container.registerInstance(MainGraphQLClient, {
            execute: vi.fn().mockResolvedValue({
                websiteBuilder: {
                    movePage: {
                        data: null,
                        error: {
                            code: "Aco/Folder/NotFound",
                            message: "Folder not found.",
                            data: { folder: { id: "folder-2" } }
                        }
                    }
                }
            })
        });
        container.register(MovePageGateway).inSingletonScope();
        container.register(MovePageRepository).inSingletonScope();
        container.register(MovePageUseCase);

        const result = await container
            .resolve(UseCaseAbstraction)
            .execute({ id: "page-1#0001", folderId: "folder-2" });

        expect(result.isFail()).toBeTrue();
        const error = result.error!;
        expect(error.is("Aco/Folder/NotFound")).toBeTrue();
        expect(error.message).toBe("Folder not found.");
        expect(error.data).toEqual({ folder: { id: "folder-2" } });
        const item = pagesCache.getItem(page => page.id === "page-1#0001");
        expect(item?.location?.folderId).toEqual("folder-1");
    });
});
