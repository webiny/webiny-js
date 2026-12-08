import { computed } from "mobx";
import { makeAutoObservable } from "mobx";
import { reaction } from "mobx";
import type { IReactionDisposer } from "mobx";
import { ListPresenter } from "@webiny/app-admin/presentation/listPresenter/abstractions.js";
import { FolderTreePresenter } from "@webiny/app-aco/presentation/folderTree/abstractions.js";
import { GetDescendantFoldersUseCase } from "@webiny/app-aco/features/folders/getDescendantFolders/abstractions.js";
import { sortFolders } from "@webiny/app-aco";
import { Confirmation } from "@webiny/app-admin/features/confirmation/abstractions.js";
import { FoldersContext } from "@webiny/app-aco/features/folders/abstractions.js";
import { describeFoldersForAssistant } from "@webiny/app-aco/presentation/folderTree/describeFoldersForAssistant.js";
import { parseIdentifier } from "@webiny/utils/parseIdentifier.js";
import type { CmsContentEntry } from "~/types.js";
import { ListEntriesUseCase } from "~/features/contentEntry/listEntries/abstractions.js";
import { DeleteEntryUseCase } from "~/features/contentEntry/deleteEntry/abstractions.js";
import { PublishEntryUseCase } from "~/features/contentEntry/publishEntry/abstractions.js";
import { UnpublishEntryUseCase } from "~/features/contentEntry/unpublishEntry/abstractions.js";
import { MoveEntryUseCase } from "~/features/contentEntry/moveEntry/abstractions.js";
import { DuplicateEntryUseCase } from "~/features/contentEntry/duplicateEntry/abstractions.js";
import { UpdateRevisionDescriptionUseCase } from "~/features/contentEntry/updateRevisionDescription/abstractions.js";
import { ContentEntriesCacheProvider } from "~/features/contentEntry/abstractions.js";
import { CmsModelContext } from "~/features/contentEntry/abstractions.js";
import { ContentEntriesPresenter as Abstraction } from "./abstractions.js";
import { type IContentEntriesViewModel } from "./abstractions.js";
import { type IDuplicateEntryResult } from "./abstractions.js";
import { ContentEntriesDataSource } from "./ContentEntriesDataSource.js";

export const TRASH_ENTRY_DIALOG = "trash-entry";
export const PUBLISH_ENTRY_DIALOG = "publish-entry";
export const UNPUBLISH_ENTRY_DIALOG = "unpublish-entry";
export const DUPLICATE_ENTRY_DIALOG = "duplicate-entry";

class ContentEntriesPresenterImpl implements Abstraction.Interface {
    private selectedEntryId: string | null = null;
    private disposeReaction: IReactionDisposer | null = null;

    constructor(
        private listPresenter: ListPresenter.Interface<CmsContentEntry>,
        private foldersPresenter: FolderTreePresenter.Interface,
        private confirmation: Confirmation.Interface,
        private modelAccessor: CmsModelContext.Interface,
        private listEntriesUseCase: ListEntriesUseCase.Interface,
        private deleteEntryUseCase: DeleteEntryUseCase.Interface,
        private publishEntryUseCase: PublishEntryUseCase.Interface,
        private unpublishEntryUseCase: UnpublishEntryUseCase.Interface,
        private moveEntryUseCase: MoveEntryUseCase.Interface,
        private duplicateEntryUseCase: DuplicateEntryUseCase.Interface,
        private updateRevisionDescriptionUseCase: UpdateRevisionDescriptionUseCase.Interface,
        private cacheProvider: ContentEntriesCacheProvider.Interface,
        private getDescendantFoldersUseCase: GetDescendantFoldersUseCase.Interface,
        private foldersContext: FoldersContext.Interface
    ) {
        makeAutoObservable<
            ContentEntriesPresenterImpl,
            | "disposeReaction"
            | "confirmation"
            | "modelAccessor"
            | "listEntriesUseCase"
            | "deleteEntryUseCase"
            | "publishEntryUseCase"
            | "unpublishEntryUseCase"
            | "moveEntryUseCase"
            | "duplicateEntryUseCase"
            | "updateRevisionDescriptionUseCase"
            | "cacheProvider"
            | "getDescendantFoldersUseCase"
            | "foldersContext"
        >(this, {
            disposeReaction: false,
            confirmation: false,
            modelAccessor: false,
            listEntriesUseCase: false,
            deleteEntryUseCase: false,
            publishEntryUseCase: false,
            unpublishEntryUseCase: false,
            moveEntryUseCase: false,
            duplicateEntryUseCase: false,
            updateRevisionDescriptionUseCase: false,
            cacheProvider: false,
            getDescendantFoldersUseCase: false,
            foldersContext: false,
            vm: computed
        });
    }

    private get model() {
        return this.modelAccessor.getModel();
    }

    get vm(): IContentEntriesViewModel {
        const appliedQuery = this.listPresenter.vm.appliedQuery;
        const hasSearch = !!appliedQuery?.search;
        const hasFilters = Object.keys(this.listPresenter.vm.filters).some(k => k !== "folderId");
        const showFolders = !hasSearch && !hasFilters;

        const childFolders = showFolders
            ? sortFolders(this.foldersPresenter.vm.childFolders ?? [], appliedQuery?.sort)
            : [];

        return {
            model: this.model,
            selectedEntryId: this.selectedEntryId,
            showingEntry: this.selectedEntryId !== null,
            showFolders,
            childFolders
        };
    }

    init(config: Abstraction.InitConfig = {}): void {
        const initialFolderId = config.initialFolderId ?? "root";

        const cache = this.cacheProvider.get(this.model.modelId);
        const dataSource = new ContentEntriesDataSource(
            this.model,
            this.listEntriesUseCase,
            cache,
            this.getDescendantFoldersUseCase,
            config.filterNames
        );

        this.listPresenter.init({
            dataSource,
            initialSort: { field: "savedOn", direction: "DESC" },
            initialFilters: { folderId: initialFolderId },
            initialSearch: config.initialSearch,
            limit: 50,
            itemLabel: { singular: "entry", plural: "entries" },
            assistant: {
                view: () => `Entries of the "${this.model.name}" content model in Headless CMS`,
                rowTitle: entry => entry.meta.title,
                // The list's rows are revisions ("abc#0002"); the entry tools take the entry's own id.
                rowId: entry => entry.entryId,
                details: () => this.describeForAssistant()
            }
        });

        if (initialFolderId !== "root") {
            this.foldersPresenter.selectFolder(initialFolderId);
        }

        this.disposeReaction = reaction(
            () => this.foldersPresenter.vm.currentFolderId,
            folderId => {
                const effectiveFolderId = folderId ?? "root";
                this.listPresenter.actions.filter.set("folderId", effectiveFolderId);
            }
        );
    }

    /**
     * What only this view knows: the model, the folders and the open entry, so "list the entries"
     * or "the Archive folder" need no lookup. `modelId` is named after the CMS tools' argument.
     */
    private describeForAssistant(): Record<string, unknown> {
        const { model, childFolders, selectedEntryId } = this.vm;
        const { currentFolderId, currentFolderTitle } = this.foldersPresenter.vm;

        const details: Record<string, unknown> = {
            modelId: model.modelId,
            modelName: model.name,
            ...describeFoldersForAssistant({
                type: this.foldersContext.type,
                currentFolderId,
                currentFolderTitle,
                childFolders
            })
        };

        if (selectedEntryId === "new") {
            details["editing"] = "a new entry, not saved yet";
        } else if (selectedEntryId) {
            const { id: entryId } = parseIdentifier(selectedEntryId);
            details["openEntryId"] = entryId;
        }

        return details;
    }

    get list(): ListPresenter.Interface<CmsContentEntry> {
        return this.listPresenter;
    }

    get folders(): FolderTreePresenter.Interface {
        return this.foldersPresenter;
    }

    selectEntry(id: string): void {
        this.selectedEntryId = id;
    }

    deselectEntry(): void {
        this.selectedEntryId = null;
    }

    createEntry(): void {
        this.selectedEntryId = "new";
    }

    async deleteEntry(id: string): Promise<boolean> {
        const model = this.model;
        const result = await this.confirmation.confirm(
            TRASH_ENTRY_DIALOG,
            { entryId: id },
            async (): Promise<boolean> => {
                const deleted = await this.deleteEntryUseCase.execute({ model, id });
                if (deleted.isOk()) {
                    return true;
                }
                // A decorator's own dialog was dismissed (e.g. a review in progress): not trashed.
                if (deleted.error.is("Cms/Entry/ActionCancelled")) {
                    return false;
                }
                // The dialog shows the error and stays open.
                throw deleted.error;
            }
        );
        return result !== false;
    }

    async publishEntry(id: string): Promise<boolean> {
        const model = this.model;
        const cache = this.cacheProvider.get(model.modelId);
        const entry = cache.getItem(item => item.id === id);
        if (!entry) {
            return false;
        }

        const result = await this.confirmation.confirm<{ revisionDescription: string }>(
            PUBLISH_ENTRY_DIALOG,
            { entry },
            async data => {
                if (data.revisionDescription) {
                    const updated = await this.updateRevisionDescriptionUseCase.execute({
                        model,
                        id,
                        revisionDescription: data.revisionDescription
                    });
                    if (updated.isFail()) {
                        throw updated.error;
                    }
                }
                const published = await this.publishEntryUseCase.execute({ model, revisionId: id });
                if (published.isFail()) {
                    throw published.error;
                }
            }
        );
        return result !== false;
    }

    async unpublishEntry(id: string): Promise<boolean> {
        const model = this.model;
        const result = await this.confirmation.confirm(
            UNPUBLISH_ENTRY_DIALOG,
            { entryId: id },
            async () => {
                const unpublished = await this.unpublishEntryUseCase.execute({
                    model,
                    revisionId: id
                });
                if (unpublished.isFail()) {
                    throw unpublished.error;
                }
            }
        );
        return result !== false;
    }

    async moveEntry(id: string, folderId: string): Promise<boolean> {
        const result = await this.moveEntryUseCase.execute({ model: this.model, id, folderId });
        if (result.isFail()) {
            throw result.error;
        }
        return true;
    }

    async duplicateEntry(entry: CmsContentEntry): Promise<IDuplicateEntryResult | false> {
        const model = this.model;
        return this.confirmation.confirm(
            DUPLICATE_ENTRY_DIALOG,
            { entry },
            async (): Promise<IDuplicateEntryResult> => {
                const result = await this.duplicateEntryUseCase.execute({
                    model,
                    revisionId: entry.id
                });
                if (result.isFail()) {
                    return { error: result.error };
                }
                return { entry: result.value };
            }
        );
    }

    dispose(): void {
        if (this.disposeReaction) {
            this.disposeReaction();
            this.disposeReaction = null;
        }
        this.listPresenter.dispose();
    }
}

export const ContentEntriesPresenter = Abstraction.createImplementation({
    implementation: ContentEntriesPresenterImpl,
    dependencies: [
        ListPresenter,
        FolderTreePresenter,
        Confirmation,
        CmsModelContext,
        ListEntriesUseCase,
        DeleteEntryUseCase,
        PublishEntryUseCase,
        UnpublishEntryUseCase,
        MoveEntryUseCase,
        DuplicateEntryUseCase,
        UpdateRevisionDescriptionUseCase,
        ContentEntriesCacheProvider,
        GetDescendantFoldersUseCase,
        FoldersContext
    ]
});
