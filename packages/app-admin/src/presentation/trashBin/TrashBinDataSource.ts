import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import type { IDataSource } from "~/presentation/listPresenter/abstractions.js";
import type { IDataSourceMeta } from "~/presentation/listPresenter/abstractions.js";
import type { IDataSourceQuery } from "~/presentation/listPresenter/abstractions.js";
import type { TrashBinItem } from "~/features/trashBin/abstractions.js";
import type { ListTrashBinItemsUseCase } from "~/features/trashBin/abstractions.js";

export class TrashBinDataSource implements IDataSource<TrashBinItem> {
    private _rows: TrashBinItem[] = [];
    private _meta: IDataSourceMeta = { cursor: null, hasMoreItems: false, totalCount: 0 };
    private _loading = false;

    constructor(private listItems: ListTrashBinItemsUseCase.Interface) {
        makeAutoObservable<TrashBinDataSource, "listItems">(this, {
            listItems: false
        });
    }

    get rows(): TrashBinItem[] {
        return this._rows;
    }

    get meta(): IDataSourceMeta {
        return this._meta;
    }

    get loading(): boolean {
        return this._loading;
    }

    async query(params: IDataSourceQuery): Promise<void> {
        this._loading = true;
        this._rows = [];

        try {
            const result = await this.listItems.execute({
                where: params.filters,
                sort: this.buildSort(params),
                limit: params.limit,
                after: params.cursor,
                search: params.search
            });

            // The list presenter shows a failed query, as it did when the gateway threw.
            if (result.isFail()) {
                throw result.error;
            }

            const { data, meta } = result.value;
            runInAction(() => {
                this._rows = data;
                this._meta = meta;
            });
        } finally {
            runInAction(() => {
                this._loading = false;
            });
        }
    }

    async loadMore(params: IDataSourceQuery): Promise<void> {
        if (!this._meta.hasMoreItems || this._loading) {
            return;
        }

        this._loading = true;

        try {
            const result = await this.listItems.execute({
                where: params.filters,
                sort: this.buildSort(params),
                limit: params.limit,
                after: this._meta.cursor ?? undefined,
                search: params.search
            });

            if (result.isFail()) {
                throw result.error;
            }

            const { data, meta } = result.value;
            runInAction(() => {
                this._rows = [...this._rows, ...data];
                this._meta = meta;
            });
        } finally {
            runInAction(() => {
                this._loading = false;
            });
        }
    }

    removeItem(id: string): void {
        this._rows = this._rows.filter(row => row.id !== id);
    }

    private buildSort(params: IDataSourceQuery): string[] | undefined {
        if (!params.sort) {
            return undefined;
        }
        return [`${params.sort.field}_${params.sort.direction}`];
    }
}
