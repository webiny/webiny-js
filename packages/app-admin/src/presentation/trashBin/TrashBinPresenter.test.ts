import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { ListPresenter } from "~/presentation/listPresenter/abstractions.js";
import { ListPresenter as ListPresenterImpl } from "~/presentation/listPresenter/ListPresenter.js";
import { AssistantPageContext } from "~/features/assistantPageContext/abstractions.js";
import { AssistantPageContext as AssistantPageContextImpl } from "~/features/assistantPageContext/AssistantPageContext.js";
import type { IDataSource } from "~/presentation/listPresenter/abstractions.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { TrashBinBulkActionGateway } from "~/features/trashBin/abstractions.js";
import { TrashBinDeleteGateway } from "~/features/trashBin/abstractions.js";
import { TrashBinListGateway } from "~/features/trashBin/abstractions.js";
import { TrashBinRestoreGateway } from "~/features/trashBin/abstractions.js";
import { type TrashBinItem } from "~/features/trashBin/abstractions.js";
import { TrashBinUseCasesFeature } from "~/features/trashBin/feature.js";
import { TrashBinPresenter as Abstraction } from "./abstractions.js";
import { TrashBinPresenter } from "./TrashBinPresenter.js";

function item(id: string): TrashBinItem {
    return {
        id,
        title: `Item ${id}`,
        location: { folderId: undefined },
        createdBy: { id: "u1", displayName: "User", type: "admin" },
        deletedBy: { id: "u1", displayName: "User", type: "admin" },
        deletedOn: "2026-10-16T10:00:00.000Z"
    } as unknown as TrashBinItem;
}

interface SetupParams {
    deleteResult?: boolean;
    deleteError?: unknown;
    restoreError?: unknown;
    bulkError?: unknown;
}

async function setup({ deleteResult = true, deleteError, restoreError, bulkError }: SetupParams) {
    const container = new Container();
    const listPresenter = {
        init: vi.fn((_config: { dataSource: IDataSource<TrashBinItem> }) => undefined),
        vm: { selection: { selectedIds: new Set<string>() } },
        actions: { selection: { deselectAll: vi.fn() }, refresh: vi.fn() }
    };
    const deleteGateway = {
        execute: vi.fn(async (_id: string) => {
            if (deleteError) {
                throw deleteError;
            }
            return deleteResult;
        })
    };
    const restoreGateway = {
        execute: vi.fn(async (id: string) => {
            if (restoreError) {
                throw restoreError;
            }
            return item(id);
        })
    };
    const bulkActionGateway = {
        execute: vi.fn(async () => {
            if (bulkError) {
                throw bulkError;
            }
            return { id: "task-1" };
        })
    };

    container.registerInstance(ListPresenter, listPresenter as unknown as ListPresenter.Interface);
    container.registerInstance(TrashBinListGateway, {
        execute: vi.fn(async () => ({
            data: [item("a"), item("b")],
            meta: { cursor: null, hasMoreItems: false, totalCount: 2 }
        }))
    });
    container.registerInstance(TrashBinDeleteGateway, deleteGateway);
    container.registerInstance(TrashBinRestoreGateway, restoreGateway);
    container.registerInstance(TrashBinBulkActionGateway, bulkActionGateway);
    TrashBinUseCasesFeature.register(container);
    container.register(TrashBinPresenter).inSingletonScope();

    const presenter = container.resolve(Abstraction);
    presenter.init({ nameColumnId: "title" });
    const dataSource = listPresenter.init.mock.calls[0][0].dataSource;
    await dataSource.query({});

    return { presenter, deleteGateway, bulkActionGateway, dataSource };
}

describe("TrashBinPresenter.deleteItem", () => {
    it("removes the row and returns true when the gateway deleted the item", async () => {
        const { presenter, deleteGateway, dataSource } = await setup({ deleteResult: true });

        const result = await presenter.actions.deleteItem("a");

        expect(result).toBe(true);
        expect(deleteGateway.execute).toHaveBeenCalledWith("a");
        expect(dataSource.rows.map(row => row.id)).toEqual(["b"]);
    });

    it("keeps the row and returns false when the gateway returned false", async () => {
        const { presenter, dataSource } = await setup({ deleteResult: false });

        const result = await presenter.actions.deleteItem("a");

        expect(result).toBe(false);
        expect(dataSource.rows.map(row => row.id)).toEqual(["a", "b"]);
    });

    it("rejects with the gateway's error and keeps the row when the delete fails", async () => {
        const { presenter, dataSource } = await setup({
            deleteError: new GatewayError({
                code: "Cms/Entry/NotAuthorized",
                message: "Not authorized!",
                data: { reason: "rwd" }
            })
        });

        const error = await presenter.actions.deleteItem("a").catch(ex => ex);

        expect(error).toBeInstanceOf(DomainError);
        expect(error.reason).toBeInstanceOf(GatewayError);
        expect(error.is("Cms/Entry/NotAuthorized")).toBe(true);
        expect(error.data).toEqual({ reason: "rwd" });
        expect(dataSource.rows.map(row => row.id)).toEqual(["a", "b"]);
    });

    it("turns a plain error thrown by an app's gateway into a DomainError", async () => {
        const thrown = new Error("Network down");
        const { presenter } = await setup({ deleteError: thrown });

        const error = await presenter.actions.deleteItem("a").catch(ex => ex);

        expect(error).toBeInstanceOf(DomainError);
        expect(error.reason).toBe(thrown);
        expect(error.code).toBe("Core/Error/Unknown");
        expect(error.message).toBe("Network down");
    });
});

describe("TrashBinPresenter.restoreItem", () => {
    it("removes the restored row", async () => {
        const { presenter, dataSource } = await setup({});

        await presenter.actions.restoreItem("a");

        expect(dataSource.rows.map(row => row.id)).toEqual(["b"]);
    });

    it("rejects with the gateway's error and keeps the row when the restore fails", async () => {
        const { presenter, dataSource } = await setup({
            restoreError: new GatewayError({ code: "Cms/Entry/NotFound", message: "Gone." })
        });

        const error = await presenter.actions.restoreItem("a").catch(ex => ex);

        expect(error.is("Cms/Entry/NotFound")).toBe(true);
        expect(error.message).toBe("Gone.");
        expect(dataSource.rows.map(row => row.id)).toEqual(["a", "b"]);
    });
});

describe("TrashBinPresenter bulk actions", () => {
    it("rejects with the gateway's error when a bulk delete fails", async () => {
        const { presenter, bulkActionGateway } = await setup({
            bulkError: new GatewayError({ code: "Core/Error/Unknown", message: "Could not start." })
        });

        const error = await presenter.actions
            .bulkDelete({ where: { id_in: ["a"] } })
            .catch(ex => ex);

        expect(bulkActionGateway.execute).toHaveBeenCalledWith({
            action: "Delete",
            where: { id_in: ["a"] },
            search: undefined
        });
        expect(error.message).toBe("Could not start.");
    });
});

describe("TrashBinPresenter assistant page context", () => {
    const setupWithList = () => {
        const container = new Container();
        container.register(AssistantPageContextImpl).inSingletonScope();
        container.register(ListPresenterImpl);
        container.registerInstance(TrashBinListGateway, {
            execute: vi.fn(async () => ({
                data: [item("a"), item("b")],
                meta: { cursor: null, hasMoreItems: false, totalCount: 2 }
            }))
        });
        container.registerInstance(TrashBinDeleteGateway, { execute: vi.fn() });
        container.registerInstance(TrashBinRestoreGateway, { execute: vi.fn() });
        container.registerInstance(TrashBinBulkActionGateway, { execute: vi.fn() });
        TrashBinUseCasesFeature.register(container);
        container.register(TrashBinPresenter).inSingletonScope();

        return {
            presenter: container.resolve(Abstraction),
            pageContext: container.resolve(AssistantPageContext)
        };
    };

    it("tells the assistant whose trash is open and what is in it, until disposed", async () => {
        const { presenter, pageContext } = setupWithList();

        presenter.init({
            nameColumnId: "title",
            assistant: {
                view: 'Deleted entries of the "Product" content model in Headless CMS',
                details: { modelId: "product" }
            }
        });

        await vi.waitFor(() => {
            expect(pageContext.get()?.details["visibleRows"]).toEqual([
                { id: "a", title: "Item a" },
                { id: "b", title: "Item b" }
            ]);
        });
        expect(pageContext.get()?.view).toBe(
            'Deleted entries of the "Product" content model in Headless CMS'
        );
        expect(pageContext.get()?.details).toMatchObject({ modelId: "product", totalCount: 2 });

        presenter.dispose();
        expect(pageContext.get()).toBeNull();
    });

    it("tells the assistant nothing when the caller gives no description", () => {
        const { presenter, pageContext } = setupWithList();

        presenter.init({ nameColumnId: "title" });

        expect(pageContext.get()).toBeNull();
    });
});
