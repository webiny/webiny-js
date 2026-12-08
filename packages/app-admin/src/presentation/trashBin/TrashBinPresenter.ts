import { computed } from "mobx";
import { makeAutoObservable } from "mobx";
import { ListPresenter } from "~/presentation/listPresenter/abstractions.js";
import { ListTrashBinItemsUseCase } from "~/features/trashBin/abstractions.js";
import { DeleteTrashBinItemUseCase } from "~/features/trashBin/abstractions.js";
import { RestoreTrashBinItemUseCase } from "~/features/trashBin/abstractions.js";
import { TrashBinBulkActionUseCase } from "~/features/trashBin/abstractions.js";
import { TrashBinPresenter as Abstraction } from "./abstractions.js";
import { type ITrashBinPresenter } from "./abstractions.js";
import { type ITrashBinPresenterConfig } from "./abstractions.js";
import { type ITrashBinViewModel } from "./abstractions.js";
import { type ITrashBinActions } from "./abstractions.js";
import { type TrashBinItem } from "./abstractions.js";
import { TrashBinDataSource } from "./TrashBinDataSource.js";

class TrashBinPresenterImpl implements ITrashBinPresenter {
    private _nameColumnId = "id";
    private _dataSource: TrashBinDataSource | null = null;

    constructor(
        private listPresenter: ListPresenter.Interface<TrashBinItem>,
        private listItemsUseCase: ListTrashBinItemsUseCase.Interface,
        private deleteItemUseCase: DeleteTrashBinItemUseCase.Interface,
        private restoreItemUseCase: RestoreTrashBinItemUseCase.Interface,
        private bulkActionUseCase: TrashBinBulkActionUseCase.Interface
    ) {
        makeAutoObservable<
            TrashBinPresenterImpl,
            "listItemsUseCase" | "deleteItemUseCase" | "restoreItemUseCase" | "bulkActionUseCase"
        >(this, {
            listItemsUseCase: false,
            deleteItemUseCase: false,
            restoreItemUseCase: false,
            bulkActionUseCase: false,
            vm: computed
        });
    }

    get vm(): ITrashBinViewModel {
        return {
            list: this.listPresenter.vm,
            nameColumnId: this._nameColumnId
        };
    }

    actions: ITrashBinActions = {
        search: {
            set: (query: string) => this.listPresenter.actions.search.set(query),
            clear: () => this.listPresenter.actions.search.clear()
        },
        sort: {
            set: (field: string, direction: "ASC" | "DESC") =>
                this.listPresenter.actions.sort.set(field, direction),
            toggle: (field: string) => this.listPresenter.actions.sort.toggle(field)
        },
        filter: {
            set: (key: string, value: unknown) => this.listPresenter.actions.filter.set(key, value),
            clear: (key: string) => this.listPresenter.actions.filter.clear(key),
            clearAll: () => this.listPresenter.actions.filter.clearAll(),
            show: () => this.listPresenter.actions.filter.show(),
            hide: () => this.listPresenter.actions.filter.hide()
        },
        selection: {
            toggle: (id: string) => this.listPresenter.actions.selection.toggle(id),
            selectRangeTo: (id: string) => this.listPresenter.actions.selection.selectRangeTo(id),
            selectAll: () => this.listPresenter.actions.selection.selectAll(),
            deselectAll: () => this.listPresenter.actions.selection.deselectAll(),
            selectRows: (ids: string[]) => this.listPresenter.actions.selection.selectRows(ids),
            isSelected: (id: string) => this.listPresenter.actions.selection.isSelected(id)
        },
        loadMore: () => this.listPresenter.actions.loadMore(),
        refresh: () => this.listPresenter.actions.refresh(),

        restoreItem: async (id: string) => {
            const result = await this.restoreItemUseCase.execute(id);
            if (result.isFail()) {
                throw result.error;
            }

            if (this._dataSource) {
                this._dataSource.removeItem(id);
            }
        },

        deleteItem: async (id: string) => {
            const result = await this.deleteItemUseCase.execute(id);
            if (result.isFail()) {
                throw result.error;
            }

            if (result.value === false) {
                return false;
            }

            if (this._dataSource) {
                this._dataSource.removeItem(id);
            }

            return true;
        },

        bulkRestore: async (params?) => {
            const selectedIds = Array.from(this.listPresenter.vm.selection.selectedIds);
            const result = await this.bulkActionUseCase.execute({
                action: "Restore",
                where: params?.where ?? { id_in: selectedIds },
                search: params?.search
            });
            if (result.isFail()) {
                throw result.error;
            }
            this.listPresenter.actions.selection.deselectAll();
            await this.listPresenter.actions.refresh();
        },

        bulkDelete: async (params?) => {
            const selectedIds = Array.from(this.listPresenter.vm.selection.selectedIds);
            const result = await this.bulkActionUseCase.execute({
                action: "Delete",
                where: params?.where ?? { id_in: selectedIds },
                search: params?.search
            });
            if (result.isFail()) {
                throw result.error;
            }
            this.listPresenter.actions.selection.deselectAll();
            await this.listPresenter.actions.refresh();
        }
    };

    init(config: ITrashBinPresenterConfig): void {
        this._nameColumnId = config.nameColumnId;

        this._dataSource = new TrashBinDataSource(this.listItemsUseCase);

        const { assistant } = config;

        this.listPresenter.init({
            dataSource: this._dataSource,
            initialSort: config.initialSort ?? { field: "deletedOn", direction: "DESC" },
            assistant: assistant && {
                view: () => assistant.view,
                rowTitle: item => item.title,
                details: () => ({ ...assistant.details })
            }
        });
    }

    dispose(): void {
        this._dataSource = null;
        this.listPresenter.dispose();
    }
}

export const TrashBinPresenter = Abstraction.createImplementation({
    implementation: TrashBinPresenterImpl,
    dependencies: [
        ListPresenter,
        ListTrashBinItemsUseCase,
        DeleteTrashBinItemUseCase,
        RestoreTrashBinItemUseCase,
        TrashBinBulkActionUseCase
    ]
});
