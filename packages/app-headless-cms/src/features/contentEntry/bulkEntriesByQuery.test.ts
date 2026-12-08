import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsModel } from "~/types.js";
import { BulkActionGateway } from "./bulkAction/abstractions.js";
import { BulkActionRepository } from "./bulkAction/BulkActionRepository.js";
import { BulkPublishEntriesByQueryFeature } from "./bulkPublishEntriesByQuery/feature.js";
import { BulkUnpublishEntriesByQueryFeature } from "./bulkUnpublishEntriesByQuery/feature.js";
import { BulkDeleteEntriesByQueryFeature } from "./bulkDeleteEntriesByQuery/feature.js";
import { BulkMoveEntriesByQueryFeature } from "./bulkMoveEntriesByQuery/feature.js";

const model = { modelId: "article", singularApiName: "Article", fields: [] } as unknown as CmsModel;

/*
 * The real `…ByQuery` use cases and the bulk action repository, with only the gateway mocked.
 */
function setup(failure?: GatewayError) {
    const gateway = {
        execute: vi.fn(async () => {
            if (failure) {
                throw failure;
            }
            return { id: "task-1" };
        })
    };

    const container = new Container();
    container.registerInstance(BulkActionGateway, gateway);
    container.register(BulkActionRepository).inSingletonScope();
    BulkPublishEntriesByQueryFeature.register(container);
    BulkUnpublishEntriesByQueryFeature.register(container);
    BulkDeleteEntriesByQueryFeature.register(container);
    BulkMoveEntriesByQueryFeature.register(container);

    return {
        gateway,
        publish: BulkPublishEntriesByQueryFeature.resolve(container).useCase,
        unpublish: BulkUnpublishEntriesByQueryFeature.resolve(container).useCase,
        trash: BulkDeleteEntriesByQueryFeature.resolve(container).useCase,
        move: BulkMoveEntriesByQueryFeature.resolve(container).useCase
    };
}

const where = { id_in: ["e1#0001", "e2#0001"] };

describe("…EntriesByQuery use cases", () => {
    it.each([
        ["publish", "Publish"],
        ["unpublish", "Unpublish"],
        ["trash", "MoveToTrash"]
    ] as const)(
        "%s starts the %s background task with the where and search, and returns its id",
        async (name, action) => {
            const fixture = setup();

            const result = await fixture[name].execute({ model, where, search: "hello" });

            expect(fixture.gateway.execute).toHaveBeenCalledWith({
                model,
                action,
                where,
                search: "hello"
            });
            expect(result.value).toEqual({ taskId: "task-1" });
        }
    );

    it("move starts the MoveToFolder task with the folder, leaving out entries already in it", async () => {
        const { gateway, move } = setup();

        const result = await move.execute({
            model,
            where: { ...where, wbyAco_location: { folderId_in: ["a", "b"] } },
            folderId: "folder-1"
        });

        expect(gateway.execute).toHaveBeenCalledWith({
            model,
            action: "MoveToFolder",
            where: {
                ...where,
                wbyAco_location: { folderId_in: ["a", "b"], folderId_not: "folder-1" }
            },
            search: undefined,
            data: { folderId: "folder-1" }
        });
        expect(result.value).toEqual({ taskId: "task-1" });
    });

    it("returns the API's error as a failed Result when the task can't start", async () => {
        const { publish } = setup(
            new GatewayError({
                code: "Cms/Entry/NotAuthorized",
                message: "Not authorized!",
                data: { model: "article" }
            })
        );

        const result = await publish.execute({ model, where });

        expect(result.isFail()).toBe(true);
        expect(result.error?.is("Cms/Entry/NotAuthorized")).toBe(true);
        expect(result.error?.message).toBe("Not authorized!");
        expect(result.error?.data).toEqual({ model: "article" });
    });
});
