import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import type { CmsContext } from "@webiny/api-headless-cms/features/shared/abstractions.js";
import { ListEntriesStorageOperation } from "@webiny/api-headless-cms/features/shared/storageOperations/entry/ListEntriesStorageOperation.js";
import { DeleteModel } from "~/features/DeleteModelTask/DeleteModel.js";

type RunParams = Parameters<DeleteModel["run"]>[0];

const createTask = (entryIds: string[]) => {
    const container = new Container();
    container.registerInstance(GetModelUseCase, {
        execute: async () => Result.ok({ modelId: "article" })
    } as never);
    container.registerInstance(ListEntriesStorageOperation, {
        execute: async (_: unknown, { where }: { where: { entryId_gte?: string } }) => {
            const from = where.entryId_gte ?? "";
            const items = entryIds
                .filter(id => id >= from)
                .map(entryId => ({ entryId, id: `${entryId}#0001` }));
            return { items, hasMoreItems: false };
        }
    } as never);
    container.registerInstance(DeleteEntryUseCase, {
        execute: async (_: unknown, id: string) => {
            entryIds.splice(entryIds.indexOf(id.split("#")[0]), 1);
            return Result.ok();
        }
    } as never);
    return new DeleteModel({ container } as CmsContext.Interface);
};

const controller = {
    runtime: { isAborted: () => false, isCloseToTimeout: () => false },
    response: { continue: (input: object) => ({ status: "continue", input }) }
};

describe("the place a model deletion saved", () => {
    it("starts over when entries before it are left", async () => {
        const entryIds = ["a", "m", "z"];
        const task = createTask(entryIds);
        const input = { modelId: "article", lastDeletedId: "k" };

        const result = await task.run({ input, controller } as unknown as RunParams);

        expect(entryIds).toEqual(["a"]);
        expect(result).toEqual({
            status: "continue",
            input: { modelId: "article", lastDeletedId: undefined }
        });
    });
});
