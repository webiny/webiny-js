import { DomainError } from "@webiny/feature/admin";
/**
 * @vitest-environment jsdom
 */
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import type { Mock } from "vitest";
import { Container } from "@webiny/di";
import { makeAutoObservable } from "mobx";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ListPresenterFeature } from "@webiny/app-admin/presentation/listPresenter/index.js";
import { FolderTreePresenter } from "@webiny/app-aco/presentation/folderTree/abstractions.js";
import { GetDescendantFoldersUseCase } from "@webiny/app-aco/features/folders/getDescendantFolders/abstractions.js";
import { Confirmation } from "@webiny/app-admin/features/confirmation/abstractions.js";
import { AssistantPageContext } from "@webiny/app-admin/features/assistantPageContext/abstractions.js";
import { AssistantPageContext as AssistantPageContextImpl } from "@webiny/app-admin/features/assistantPageContext/AssistantPageContext.js";
import { FoldersContext } from "@webiny/app-aco/features/folders/abstractions.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsModel } from "~/types.js";
import { ContentEntriesCacheProvider } from "~/features/contentEntry/ContentEntriesCacheProvider.js";
import { CmsModelContext } from "~/features/contentEntry/abstractions.js";
import { CmsModelContext as CmsModelContextImpl } from "~/features/contentEntry/CmsModelContext.js";
import { ListEntriesFeature } from "~/features/contentEntry/listEntries/feature.js";
import { DeleteEntryFeature } from "~/features/contentEntry/deleteEntry/feature.js";
import { PublishEntryFeature } from "~/features/contentEntry/publishEntry/feature.js";
import { UnpublishEntryFeature } from "~/features/contentEntry/unpublishEntry/feature.js";
import { MoveEntryFeature } from "~/features/contentEntry/moveEntry/feature.js";
import { DuplicateEntryFeature } from "~/features/contentEntry/duplicateEntry/feature.js";
import { UpdateRevisionDescriptionFeature } from "~/features/contentEntry/updateRevisionDescription/feature.js";
import { ListEntriesGateway } from "~/features/contentEntry/listEntries/abstractions.js";
import { DeleteEntryGateway } from "~/features/contentEntry/deleteEntry/abstractions.js";
import { PublishEntryGateway } from "~/features/contentEntry/publishEntry/abstractions.js";
import { PublishEntryUseCase } from "~/features/contentEntry/publishEntry/abstractions.js";
import { UnpublishEntryGateway } from "~/features/contentEntry/unpublishEntry/abstractions.js";
import { MoveEntryGateway } from "~/features/contentEntry/moveEntry/abstractions.js";
import { DuplicateEntryGateway } from "~/features/contentEntry/duplicateEntry/abstractions.js";
import { UpdateRevisionDescriptionGateway } from "~/features/contentEntry/updateRevisionDescription/abstractions.js";
import { EventPublisher } from "@webiny/app/features/eventPublisher/index.js";
import { ContentEntriesPresenter as Abstraction } from "./abstractions.js";
import { ContentEntriesPresenter } from "./ContentEntriesPresenter.js";
import type { IContentEntriesPresenter } from "./abstractions.js";
import type { IFolderTreeViewModel } from "@webiny/app-aco/presentation/folderTree/abstractions.js";
import type { IFolderOperationState } from "@webiny/app-aco/presentation/folderTree/abstractions.js";

const MODEL: CmsModel = {
    modelId: "testModel",
    name: "Test Model",
    singularApiName: "TestModel",
    pluralApiName: "TestModels",
    fields: [],
    layout: [],
    group: "group-1",
    titleFieldId: "title",
    descriptionFieldId: null,
    imageFieldId: null,
    tags: [],
    savedOn: ""
} as unknown as CmsModel;

function createEntry(
    entryId: string,
    folderId: string,
    overrides: Partial<CmsContentEntry> = {}
): CmsContentEntry {
    return {
        id: `${entryId}#0001`,
        entryId,
        meta: {
            title: entryId,
            status: "draft",
            version: 1,
            locked: false
        },
        wbyAco_location: { folderId },
        values: {},
        createdBy: { id: "user-1", displayName: "Test", type: "admin" },
        createdOn: "2024-01-01T00:00:00Z",
        savedOn: "2024-01-01T00:00:00Z",
        ...overrides
    } as unknown as CmsContentEntry;
}

class MockFolderTreePresenter implements FolderTreePresenter.Interface {
    private _currentFolderId: string | null = null;

    constructor() {
        makeAutoObservable(this);
    }

    get vm(): IFolderTreeViewModel {
        return {
            folders: [],
            tree: [],
            currentFolderId: this._currentFolderId,
            currentFolder: null,
            isRootFolder: this._currentFolderId === null,
            currentFolderTitle: "Home",
            childFolders: [],
            loading: false,
            loadingNodeIds: [],
            operation: { active: false, mode: null } as IFolderOperationState
        };
    }

    selectFolder(folderId: string | null): void {
        this._currentFolderId = folderId;
    }

    createFolder(): void {}
    editFolder(): void {}
    async deleteFolder(): Promise<void> {}
    async moveFolder(): Promise<void> {}
    async loadChildFolders(): Promise<void> {}
    canManageStructure(): boolean {
        return true;
    }
    getAncestorIds(): string[] {
        return [];
    }
    async submitOperation(): Promise<boolean> {
        return true;
    }
    cancelOperation(): void {}
    onFolderChange(): () => void {
        return () => {};
    }
}

interface TestSetup {
    presenter: IContentEntriesPresenter;
    listEntriesGateway: { execute: Mock };
    moveEntryGateway: { execute: Mock };
    deleteEntryGateway: { execute: Mock };
    duplicateEntryGateway: { execute: Mock };
    getDescendantFolders: Mock;
    foldersPresenter: MockFolderTreePresenter;
    publishEntryGateway: { execute: Mock };
    container: Container;
}

function setup(): TestSetup {
    const container = new Container();

    ListPresenterFeature.register(container);

    const foldersPresenter = new MockFolderTreePresenter();
    container.registerInstance(FolderTreePresenter, foldersPresenter);

    container.registerInstance(Confirmation, {
        confirm: vi.fn(async (_name, _params, execute) => {
            if (execute) {
                return await execute(undefined);
            }
            return true;
        })
    } as unknown as Confirmation.Interface);

    const getDescendantFolders = vi.fn().mockReturnValue([]);
    container.registerInstance(GetDescendantFoldersUseCase, {
        execute: getDescendantFolders
    });

    container.registerInstance(EventPublisher, { publish: vi.fn() });
    container.register(ContentEntriesCacheProvider).inSingletonScope();
    container.register(CmsModelContextImpl).inSingletonScope();
    container.resolve(CmsModelContext).setModel(MODEL);

    ListEntriesFeature.register(container);
    DeleteEntryFeature.register(container);
    PublishEntryFeature.register(container);
    UnpublishEntryFeature.register(container);
    MoveEntryFeature.register(container);
    DuplicateEntryFeature.register(container);
    UpdateRevisionDescriptionFeature.register(container);

    const listEntriesGateway = { execute: vi.fn() };
    const moveEntryGateway = { execute: vi.fn() };
    const deleteEntryGateway = { execute: vi.fn() };

    container.registerInstance(ListEntriesGateway, listEntriesGateway);
    container.registerInstance(MoveEntryGateway, moveEntryGateway);
    container.registerInstance(DeleteEntryGateway, deleteEntryGateway);
    const duplicateEntryGateway = { execute: vi.fn() };
    container.registerInstance(DuplicateEntryGateway, duplicateEntryGateway);
    const publishEntryGateway = { execute: vi.fn() };
    container.registerInstance(PublishEntryGateway, publishEntryGateway);
    container.registerInstance(UnpublishEntryGateway, { execute: vi.fn() });
    container.registerInstance(UpdateRevisionDescriptionGateway, { execute: vi.fn() });

    container.registerInstance(FoldersContext, { type: "cms:testModel" });
    container.register(AssistantPageContextImpl).inSingletonScope();

    container.register(ContentEntriesPresenter).inSingletonScope();
    const presenter = container.resolve(Abstraction);

    return {
        presenter,
        listEntriesGateway,
        moveEntryGateway,
        deleteEntryGateway,
        duplicateEntryGateway,
        getDescendantFolders,
        foldersPresenter,
        publishEntryGateway,
        container
    };
}

async function initPresenter(
    t: TestSetup,
    gatewayResponse: { data: CmsContentEntry[]; meta?: object }
) {
    t.listEntriesGateway.execute.mockResolvedValueOnce({
        data: gatewayResponse.data,
        meta: gatewayResponse.meta ?? {
            cursor: null,
            hasMoreItems: false,
            totalCount: gatewayResponse.data.length
        }
    });

    t.presenter.init();

    await vi.waitFor(() => {
        expect(t.presenter.list.vm.pagination.loading).toBe(false);
    });
}

describe("ContentEntriesPresenter", () => {
    let t: TestSetup;

    beforeEach(() => {
        t = setup();
    });

    describe("initial load", () => {
        it("should show root entries after setModel", async () => {
            const entries = [createEntry("entry-1", "root"), createEntry("entry-2", "root")];

            await initPresenter(t, { data: entries });

            expect(t.presenter.list.vm.rows).toHaveLength(2);
            expect(t.presenter.list.vm.rows.map(r => r.entryId)).toEqual(["entry-1", "entry-2"]);
        });

        it("should send folderId=root in the gateway query", async () => {
            await initPresenter(t, { data: [] });

            expect(t.listEntriesGateway.execute).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        wbyAco_location: { folderId: "root" }
                    })
                })
            );
        });

        it("should set model after init", async () => {
            await initPresenter(t, { data: [] });

            expect(t.presenter.vm.model).toStrictEqual(MODEL);
        });
    });

    describe("assistant page context", () => {
        const current = () => t.container.resolve(AssistantPageContext).get();

        it("tells the assistant the model and folder type once initialised", async () => {
            expect(current()).toBeNull();

            await initPresenter(t, { data: [] });

            expect(current()).toEqual({
                view: 'Entries of the "Test Model" content model in Headless CMS',
                details: {
                    items: "entries",
                    totalCount: 0,
                    visibleRows: [],
                    modelId: "testModel",
                    modelName: "Test Model",
                    folderType: "cms:testModel",
                    currentFolder: null,
                    visibleFolders: []
                }
            });
        });

        it("follows the open folder and the open entry", async () => {
            await initPresenter(t, { data: [] });

            t.foldersPresenter.selectFolder("folder-1");
            t.presenter.selectEntry("entry-1#0002");

            expect(current()?.details).toMatchObject({
                currentFolder: { id: "folder-1", title: "Home" },
                openEntryId: "entry-1"
            });
        });

        it("stays under a context set over it while the list changes", async () => {
            await initPresenter(t, { data: [] });
            const drawer = { view: "Entry revisions", details: {} };
            t.container.resolve(AssistantPageContext).set(drawer);

            t.foldersPresenter.selectFolder("folder-1");

            expect(current()).toEqual(drawer);
        });

        it("takes its context back on dispose, leaving one set before it", async () => {
            const pageContext = t.container.resolve(AssistantPageContext);
            const page = { view: "Dashboard", details: {} };
            pageContext.set(page);

            await initPresenter(t, { data: [] });
            expect(current()?.view).toContain("Test Model");

            t.presenter.dispose();
            expect(current()).toEqual(page);
        });
    });

    describe("folder navigation", () => {
        it("should filter to folder entries when navigating to a subfolder", async () => {
            const rootEntries = [createEntry("root-1", "root")];
            await initPresenter(t, { data: rootEntries });

            const folderEntries = [
                createEntry("folder-1", "folder-a"),
                createEntry("folder-2", "folder-a")
            ];

            t.listEntriesGateway.execute.mockResolvedValueOnce({
                data: folderEntries,
                meta: { cursor: null, hasMoreItems: false, totalCount: 2 }
            });

            t.foldersPresenter.selectFolder("folder-a");

            await vi.waitFor(() => {
                expect(t.presenter.list.vm.rows).toHaveLength(2);
            });

            expect(t.presenter.list.vm.rows.map(r => r.entryId)).toEqual(["folder-1", "folder-2"]);
        });

        it("should show only root entries when navigating back to root", async () => {
            const rootEntries = [createEntry("root-1", "root")];
            await initPresenter(t, { data: rootEntries });

            const folderEntries = [createEntry("folder-1", "folder-a")];
            t.listEntriesGateway.execute.mockResolvedValueOnce({
                data: folderEntries,
                meta: { cursor: null, hasMoreItems: false, totalCount: 1 }
            });

            t.foldersPresenter.selectFolder("folder-a");

            await vi.waitFor(() => {
                expect(t.presenter.list.vm.rows).toHaveLength(1);
                expect(t.presenter.list.vm.rows[0].entryId).toBe("folder-1");
            });

            t.listEntriesGateway.execute.mockResolvedValueOnce({
                data: rootEntries,
                meta: { cursor: null, hasMoreItems: false, totalCount: 1 }
            });

            t.foldersPresenter.selectFolder(null);

            await vi.waitFor(() => {
                expect(t.presenter.list.vm.rows).toHaveLength(1);
                expect(t.presenter.list.vm.rows[0].entryId).toBe("root-1");
            });
        });

        it("should not leak subfolder entries into root view", async () => {
            const rootEntries = [createEntry("root-1", "root")];
            await initPresenter(t, { data: rootEntries });

            t.listEntriesGateway.execute.mockResolvedValueOnce({
                data: [createEntry("folder-1", "folder-a")],
                meta: { cursor: null, hasMoreItems: false, totalCount: 1 }
            });

            t.foldersPresenter.selectFolder("folder-a");
            await vi.waitFor(() => {
                expect(t.presenter.list.vm.rows).toHaveLength(1);
            });

            t.listEntriesGateway.execute.mockResolvedValueOnce({
                data: rootEntries,
                meta: { cursor: null, hasMoreItems: false, totalCount: 1 }
            });

            t.foldersPresenter.selectFolder(null);
            await vi.waitFor(() => {
                expect(t.presenter.list.vm.rows).toHaveLength(1);
                expect(t.presenter.list.vm.rows[0].entryId).toBe("root-1");
            });
        });
    });

    describe("search", () => {
        it("should show only search results from API", async () => {
            const rootEntries = [createEntry("entry-1", "root"), createEntry("entry-2", "root")];
            await initPresenter(t, { data: rootEntries });

            const searchResults = [createEntry("entry-1", "root")];
            t.listEntriesGateway.execute.mockResolvedValueOnce({
                data: searchResults,
                meta: { cursor: null, hasMoreItems: false, totalCount: 1 }
            });

            t.presenter.list.actions.search.set("entry-1");

            await vi.waitFor(() => {
                expect(t.presenter.list.vm.rows).toHaveLength(1);
            });

            expect(t.presenter.list.vm.rows[0].entryId).toBe("entry-1");
        });

        it("should include entries from subfolders when searching from root", async () => {
            await initPresenter(t, { data: [] });

            const searchResults = [
                createEntry("root-1", "root"),
                createEntry("folder-1", "folder-a")
            ];
            t.listEntriesGateway.execute.mockResolvedValueOnce({
                data: searchResults,
                meta: { cursor: null, hasMoreItems: false, totalCount: 2 }
            });

            t.presenter.list.actions.search.set("test");

            await vi.waitFor(() => {
                expect(t.presenter.list.vm.rows).toHaveLength(2);
            });
        });

        it("should search with folderId_in containing all descendant folders when in a subfolder", async () => {
            const folderEntries = [createEntry("folder-1", "folder-a")];
            t.listEntriesGateway.execute.mockResolvedValueOnce({
                data: folderEntries,
                meta: { cursor: null, hasMoreItems: false, totalCount: 1 }
            });

            t.presenter.init({ initialFolderId: "folder-a" });

            await vi.waitFor(() => {
                expect(t.presenter.list.vm.pagination.loading).toBe(false);
            });

            t.getDescendantFolders.mockReturnValue([
                { id: "folder-a" },
                { id: "folder-a-1" },
                { id: "folder-a-2" }
            ]);

            t.listEntriesGateway.execute.mockResolvedValueOnce({
                data: [
                    createEntry("folder-1", "folder-a"),
                    createEntry("sub-1", "folder-a-1"),
                    createEntry("sub-2", "folder-a-2")
                ],
                meta: { cursor: null, hasMoreItems: false, totalCount: 3 }
            });

            t.presenter.list.actions.search.set("test");

            await vi.waitFor(() => {
                expect(t.presenter.list.vm.rows).toHaveLength(3);
            });

            expect(t.getDescendantFolders).toHaveBeenCalledWith("folder-a");

            const searchCall = t.listEntriesGateway.execute.mock.calls.at(-1) ?? [];
            expect(searchCall[0].where).toEqual(
                expect.objectContaining({
                    wbyAco_location: {
                        folderId_in: ["folder-a", "folder-a-1", "folder-a-2"]
                    }
                })
            );
        });

        it("should restore folder view when clearing search", async () => {
            const rootEntries = [createEntry("entry-1", "root"), createEntry("entry-2", "root")];
            await initPresenter(t, { data: rootEntries });

            t.listEntriesGateway.execute.mockResolvedValueOnce({
                data: [createEntry("entry-1", "root")],
                meta: { cursor: null, hasMoreItems: false, totalCount: 1 }
            });

            t.presenter.list.actions.search.set("entry-1");

            await vi.waitFor(() => {
                expect(t.presenter.list.vm.rows).toHaveLength(1);
            });

            t.listEntriesGateway.execute.mockResolvedValueOnce({
                data: rootEntries,
                meta: { cursor: null, hasMoreItems: false, totalCount: 2 }
            });

            t.presenter.list.actions.search.clear();

            await vi.waitFor(() => {
                expect(t.presenter.list.vm.rows).toHaveLength(2);
            });
        });
    });

    describe("status filter", () => {
        it("should filter by status locally", async () => {
            const entries = [
                createEntry("draft-1", "root", {
                    meta: {
                        title: "draft-1",
                        status: "draft",
                        version: 1,
                        locked: false
                    }
                }),
                createEntry("published-1", "root", {
                    meta: {
                        title: "published-1",
                        status: "published",
                        version: 1,
                        locked: false
                    }
                })
            ];
            await initPresenter(t, { data: entries });

            t.listEntriesGateway.execute.mockResolvedValueOnce({
                data: entries.filter(e => (e.meta as { status: string }).status === "published"),
                meta: { cursor: null, hasMoreItems: false, totalCount: 1 }
            });

            t.presenter.list.actions.filter.set("status", "published");

            await vi.waitFor(() => {
                expect(t.presenter.list.vm.rows).toHaveLength(1);
                expect(t.presenter.list.vm.rows[0].entryId).toBe("published-1");
            });
        });
    });

    describe("move entry", () => {
        it("should remove entry from current view after move", async () => {
            const entries = [createEntry("entry-1", "root"), createEntry("entry-2", "root")];
            await initPresenter(t, { data: entries });

            t.moveEntryGateway.execute.mockResolvedValueOnce(true);

            await t.presenter.moveEntry("entry-1#0001", "folder-b");

            await vi.waitFor(() => {
                expect(t.presenter.list.vm.rows).toHaveLength(1);
                expect(t.presenter.list.vm.rows[0].entryId).toBe("entry-2");
            });
        });
    });

    describe("duplicate entry", () => {
        it("should add the duplicated entry to the current view", async () => {
            const entries = [
                createEntry("entry-2", "root", { savedOn: "2024-01-02T00:00:00.000Z" }),
                createEntry("entry-1", "root", { savedOn: "2024-01-01T00:00:00.000Z" })
            ];
            await initPresenter(t, { data: entries });

            const duplicate = createEntry("entry-3", "root", {
                savedOn: "2024-01-03T00:00:00.000Z"
            });
            t.duplicateEntryGateway.execute.mockResolvedValueOnce(duplicate);

            const result = await t.presenter.duplicateEntry(entries[1]);

            expect(result).toEqual({ entry: duplicate });
            expect(t.duplicateEntryGateway.execute).toHaveBeenCalledWith({
                model: MODEL,
                revisionId: "entry-1#0001"
            });
            await vi.waitFor(() => {
                expect(t.presenter.list.vm.rows.map(r => r.entryId)).toEqual([
                    "entry-3",
                    "entry-2",
                    "entry-1"
                ]);
            });
        });

        it("should return the error when duplication fails", async () => {
            const entries = [createEntry("entry-1", "root")];
            await initPresenter(t, { data: entries });

            const error = new GatewayError({
                code: "Cms/Entry/NotAuthorized",
                message: "Not allowed."
            });
            t.duplicateEntryGateway.execute.mockRejectedValueOnce(error);

            const result = await t.presenter.duplicateEntry(entries[0]);

            expect(result).toEqual({ error: expect.any(DomainError) });
            const returned = (result as { error: DomainError }).error;
            expect(returned).toMatchObject({
                code: "Cms/Entry/NotAuthorized",
                message: "Not allowed."
            });
            expect(returned.reason).toBe(error);
            expect(t.presenter.list.vm.rows).toHaveLength(1);
        });
    });

    describe("delete entry", () => {
        it("should remove entry from current view after delete", async () => {
            const entries = [createEntry("entry-1", "root"), createEntry("entry-2", "root")];
            await initPresenter(t, { data: entries });

            t.deleteEntryGateway.execute.mockResolvedValueOnce(true);

            await t.presenter.deleteEntry("entry-1#0001");

            await vi.waitFor(() => {
                expect(t.presenter.list.vm.rows).toHaveLength(1);
                expect(t.presenter.list.vm.rows[0].entryId).toBe("entry-2");
            });
        });
    });

    describe("vm", () => {
        it("should set model on init", () => {
            t.listEntriesGateway.execute.mockResolvedValueOnce({
                data: [],
                meta: { cursor: null, hasMoreItems: false, totalCount: 0 }
            });
            t.presenter.init();
            expect(t.presenter.vm.model).toStrictEqual(MODEL);
        });

        it("should track selected entry", async () => {
            await initPresenter(t, { data: [] });

            expect(t.presenter.vm.showingEntry).toBe(false);

            t.presenter.selectEntry("some-id");
            expect(t.presenter.vm.selectedEntryId).toBe("some-id");
            expect(t.presenter.vm.showingEntry).toBe(true);

            t.presenter.deselectEntry();
            expect(t.presenter.vm.selectedEntryId).toBeNull();
            expect(t.presenter.vm.showingEntry).toBe(false);
        });

        it("should set selectedEntryId to 'new' on createEntry", async () => {
            await initPresenter(t, { data: [] });

            t.presenter.createEntry();
            expect(t.presenter.vm.selectedEntryId).toBe("new");
        });

        it("should show folders when no search or non-folder filters active", async () => {
            await initPresenter(t, { data: [] });

            expect(t.presenter.vm.showFolders).toBe(true);

            t.listEntriesGateway.execute.mockResolvedValueOnce({
                data: [],
                meta: { cursor: null, hasMoreItems: false, totalCount: 0 }
            });

            t.presenter.list.actions.search.set("test");

            await vi.waitFor(() => {
                expect(t.presenter.vm.showFolders).toBe(false);
            });
        });
    });

    describe("publish entry", () => {
        /**
         * Publishing is not a content modification: the API returns the entry with its
         * `savedOn` unchanged, so the entry must keep its position in a list sorted by `savedOn`.
         */
        const entries = [
            createEntry("entry-3", "root", { savedOn: "2024-01-03T00:00:00.000Z" }),
            createEntry("entry-2", "root", { savedOn: "2024-01-02T00:00:00.000Z" }),
            createEntry("entry-1", "root", { savedOn: "2024-01-01T00:00:00.000Z" })
        ];

        const publish = async (entry: CmsContentEntry) => {
            t.publishEntryGateway.execute.mockResolvedValueOnce({
                ...entry,
                meta: { ...entry.meta, status: "published", locked: true }
            });
            await t.container
                .resolve(PublishEntryUseCase)
                .execute({ model: MODEL, revisionId: entry.id });
        };

        it("should keep a published entry in its position", async () => {
            await initPresenter(t, { data: entries });

            await publish(entries[1]);

            const rows = t.presenter.list.vm.rows;
            expect(rows.map(r => r.entryId)).toEqual(["entry-3", "entry-2", "entry-1"]);
            expect((rows[1].meta as { status: string }).status).toBe("published");
        });

        it("should keep a published entry in its position when sorted ascending", async () => {
            await initPresenter(t, { data: entries });

            t.listEntriesGateway.execute.mockResolvedValueOnce({
                data: [...entries].reverse(),
                meta: { cursor: null, hasMoreItems: false, totalCount: entries.length }
            });
            t.presenter.list.actions.sort.set("savedOn", "ASC");
            await vi.waitFor(() => {
                expect(t.presenter.list.vm.appliedQuery?.sort?.direction).toBe("ASC");
            });

            await publish(entries[1]);

            expect(t.presenter.list.vm.rows.map(r => r.entryId)).toEqual([
                "entry-1",
                "entry-2",
                "entry-3"
            ]);
        });
    });
});
