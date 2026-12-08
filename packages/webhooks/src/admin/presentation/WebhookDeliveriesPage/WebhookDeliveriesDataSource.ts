import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import type { IDataSource } from "@webiny/app-admin/presentation/listPresenter/abstractions.js";
import type { IDataSourceQuery } from "@webiny/app-admin/presentation/listPresenter/abstractions.js";
import type { IDataSourceMeta } from "@webiny/app-admin/presentation/listPresenter/abstractions.js";
import type { WebhookDelivery } from "~/admin/shared/types.js";
import type { IListWebhookDeliveriesUseCase } from "~/admin/features/listWebhookDeliveries/abstractions.js";
import type { ListWebhookDeliveriesWhere } from "~/admin/features/listWebhookDeliveries/abstractions.js";

export class WebhookDeliveriesDataSource implements IDataSource<WebhookDelivery> {
    private _rows: WebhookDelivery[] = [];
    private _meta: IDataSourceMeta = { cursor: null, hasMoreItems: false, totalCount: 0 };
    private _loading = false;

    constructor(private readonly listDeliveriesUseCase: IListWebhookDeliveriesUseCase) {
        makeAutoObservable<WebhookDeliveriesDataSource, "listDeliveriesUseCase">(this, {
            listDeliveriesUseCase: false
        });
    }

    get rows(): WebhookDelivery[] {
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
        const result = await this.listDeliveriesUseCase.execute({
            where: (params.filters ?? {}) as ListWebhookDeliveriesWhere,
            limit: params.limit,
            after: params.cursor
        });
        if (result.isFail()) {
            throw result.error;
        }
        const { data, meta } = result.value;
        runInAction(() => {
            this._rows = data;
            this._meta = {
                cursor: meta.cursor,
                hasMoreItems: meta.hasMoreItems,
                totalCount: meta.totalCount
            };
            this._loading = false;
        });
    }

    async loadMore(params: IDataSourceQuery): Promise<void> {
        if (!this._meta.hasMoreItems || this._loading) {
            return;
        }
        this._loading = true;
        const result = await this.listDeliveriesUseCase.execute({
            where: (params.filters ?? {}) as ListWebhookDeliveriesWhere,
            limit: params.limit,
            after: this._meta.cursor ?? undefined
        });
        if (result.isFail()) {
            throw result.error;
        }
        const { data, meta } = result.value;
        runInAction(() => {
            this._rows = [...this._rows, ...data];
            this._meta = {
                cursor: meta.cursor,
                hasMoreItems: meta.hasMoreItems,
                totalCount: meta.totalCount
            };
            this._loading = false;
        });
    }
}
