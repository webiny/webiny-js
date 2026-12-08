import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { WbPageStatus } from "~/constants.js";
import { fullPageCache } from "~/domain/Page/index.js";
import { PageNotFoundError } from "~/domain/Page/errors.js";
import { GetPageUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetPageGateway as GatewayAbstraction } from "./abstractions.js";
import { GetPageUseCase } from "./GetPageUseCase.js";
import { GetPageRepository } from "./GetPageRepository.js";
import { FullPageCache } from "~/features/pages/shared/abstractions.js";

describe("GetPage", () => {
    const gateway = {
        execute: vi.fn().mockResolvedValue({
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
    };

    beforeEach(() => {
        fullPageCache.clear();
        vi.clearAllMocks();
    });

    it("should be able to get a page", async () => {
        const container = new Container();
        container.registerInstance(FullPageCache, fullPageCache);
        container.registerInstance(GatewayAbstraction, gateway);
        container.register(GetPageRepository).inSingletonScope();
        container.register(GetPageUseCase);

        const getPage = container.resolve(UseCaseAbstraction);

        expect(fullPageCache.hasItems()).toBeFalse();

        const result = await getPage.execute({ id: "page-1#0001" });

        expect(result.isOk()).toBe(true);
        expect(result.value.id).toBe("page-1#0001");
        expect(gateway.execute).toHaveBeenCalledTimes(1);
        expect(gateway.execute).toHaveBeenLastCalledWith("page-1#0001");
        expect(fullPageCache.hasItems()).toBeTrue();

        const items = fullPageCache.getItems();
        expect(items.length).toEqual(1);

        const item = fullPageCache.getItem(p => p.entryId === "page-1");
        expect(item).toBeDefined();
        expect(item?.id).toEqual("page-1#0001");
        expect(item?.entryId).toEqual("page-1");
    });

    it("should be able to get a page more than once (returned from cache)", async () => {
        const container = new Container();
        container.registerInstance(FullPageCache, fullPageCache);
        container.registerInstance(GatewayAbstraction, gateway);
        container.register(GetPageRepository).inSingletonScope();
        container.register(GetPageUseCase);

        const getPage = container.resolve(UseCaseAbstraction);

        expect(fullPageCache.hasItems()).toBeFalse();

        // execute the first time
        await getPage.execute({ id: "page-1#0001" });
        expect(gateway.execute).toHaveBeenCalledTimes(1);
        expect(gateway.execute).toHaveBeenLastCalledWith("page-1#0001");
        expect(fullPageCache.hasItems()).toBeTrue();

        // execute the second time
        await getPage.execute({ id: "page-1#0001" });
        expect(gateway.execute).toHaveBeenCalledTimes(1);
        expect(gateway.execute).toHaveBeenLastCalledWith("page-1#0001");
        expect(fullPageCache.hasItems()).toBeTrue();

        const items = fullPageCache.getItems();
        expect(items.length).toEqual(1);

        const item = fullPageCache.getItem(p => p.entryId === "page-1");
        expect(item).toBeDefined();
        expect(item?.id).toEqual("page-1#0001");
        expect(item?.entryId).toEqual("page-1");
    });

    it("should handle gateway errors gracefully", async () => {
        const errorGateway = {
            execute: vi.fn().mockRejectedValue(new Error("Gateway error"))
        };

        const container = new Container();
        container.registerInstance(FullPageCache, fullPageCache);
        container.registerInstance(GatewayAbstraction, errorGateway);
        container.register(GetPageRepository).inSingletonScope();
        container.register(GetPageUseCase);

        const getPage = container.resolve(UseCaseAbstraction);

        expect(fullPageCache.hasItems()).toBeFalse();

        const result = await getPage.execute({ id: "page-1#0001" });

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(Error);
        expect(result.error.message).toBe("Gateway error");

        expect(errorGateway.execute).toHaveBeenCalledTimes(1);
        expect(fullPageCache.hasItems()).toBeFalse();
    });

    it("fails with PageNotFoundError when the API returns no page and no error", async () => {
        const container = new Container();
        container.registerInstance(FullPageCache, fullPageCache);
        container.registerInstance(GatewayAbstraction, {
            execute: vi.fn().mockResolvedValue(null)
        });
        container.register(GetPageRepository).inSingletonScope();
        container.register(GetPageUseCase);

        const result = await container.resolve(UseCaseAbstraction).execute({ id: "page-9#0001" });

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(PageNotFoundError);
        expect(result.error.is("WebsiteBuilder/Page/NotFound")).toBe(true);
        if (result.error.is("WebsiteBuilder/Page/NotFound")) {
            expect(result.error.data.id).toBe("page-9#0001");
        }
        expect(fullPageCache.hasItems()).toBeFalse();
    });
});
