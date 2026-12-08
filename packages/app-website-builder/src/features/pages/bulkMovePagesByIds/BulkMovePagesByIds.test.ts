import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ListCache } from "@webiny/app-admin/features/listCache/index.js";
import type { Page } from "~/domain/Page/Page.js";
import { PageListCache } from "~/features/pages/shared/abstractions.js";
import { MovePageGateway } from "~/features/pages/movePage/abstractions.js";
import { MovePageRepository } from "~/features/pages/movePage/MovePageRepository.js";
import { BulkMovePagesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { BulkMovePagesByIdsUseCase } from "./BulkMovePagesByIdsUseCase.js";

/*
 * The real bulk use case and move repository, with only the gateway mocked.
 */
function setup(failing: string[]) {
    const gateway: MovePageGateway.Interface = {
        execute: vi.fn(async (id: string) => {
            if (failing.includes(id)) {
                throw new GatewayError({ code: "NOT_AUTHORIZED", message: "Not authorized!" });
            }
        })
    };

    const container = new Container();
    container.registerInstance(PageListCache, new ListCache<Page>("entryId"));
    container.registerInstance(MovePageGateway, gateway);
    container.register(MovePageRepository).inSingletonScope();
    container.register(BulkMovePagesByIdsUseCase);

    return { gateway, useCase: container.resolve(UseCaseAbstraction) };
}

describe("BulkMovePagesByIdsUseCase", () => {
    it("moves every page to the folder and reports a failed one in its own item", async () => {
        const { gateway, useCase } = setup(["p1"]);

        const outcome = await useCase.execute({ ids: ["p1", "p2"], folderId: "folder-2" });

        expect(gateway.execute).toHaveBeenCalledWith("p1", "folder-2");
        expect(gateway.execute).toHaveBeenCalledWith("p2", "folder-2");

        const [first, second] = outcome.value;
        expect(first.id).toBe("p1");
        expect(first.result.error?.code).toBe("NOT_AUTHORIZED");
        expect(second.id).toBe("p2");
        expect(second.result.isOk()).toBe(true);
    });
});
