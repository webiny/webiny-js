import { makeObservable } from "mobx";
import { observable } from "mobx";
import { runInAction } from "mobx";
import { SimpleDataSource } from "@webiny/app-admin/presentation/listPresenter/SimpleDataSource.js";
import type { IDataSourceQuery } from "@webiny/app-admin/presentation/listPresenter/abstractions.js";
import type { FetchResult } from "@webiny/app-admin/presentation/listPresenter/FolderAwareDataSource.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsModel } from "~/types.js";
import type { CmsReferenceEntry } from "~/features/contentEntry/refTypes.js";
import type { IListEntriesUseCase } from "~/features/contentEntry/listEntries/abstractions.js";

function toReferenceEntry(entry: CmsContentEntry, model: CmsModel): CmsReferenceEntry {
    return {
        id: entry.id,
        entryId: entry.entryId,
        status: entry.meta.status,
        title: entry.meta.title,
        description: entry.meta.description || null,
        image: entry.meta.image || null,
        createdOn: entry.createdOn,
        savedOn: entry.savedOn,
        createdBy: entry.createdBy,
        modifiedBy: entry.modifiedBy,
        model: { modelId: model.modelId, name: model.name },
        published:
            entry.meta.status === "published"
                ? { id: entry.id, entryId: entry.entryId, title: entry.meta.title }
                : null,
        wbyAco_location: entry.wbyAco_location ? { folderId: entry.wbyAco_location.folderId } : null
    };
}

export class RefDialogSingleModelDataSource extends SimpleDataSource<CmsReferenceEntry> {
    private items: CmsReferenceEntry[] = [];

    constructor(
        private model: CmsModel,
        private listEntriesUseCase: IListEntriesUseCase
    ) {
        super();
        makeObservable<RefDialogSingleModelDataSource, "items">(this, {
            items: observable
        });
    }

    get rows(): CmsReferenceEntry[] {
        return this.items;
    }

    async fetch(params: IDataSourceQuery): Promise<FetchResult<CmsReferenceEntry>> {
        const sort = params.sort ? [`${params.sort.field}_${params.sort.direction}`] : undefined;

        const result = await this.listEntriesUseCase.execute({
            model: this.model,
            where: params.filters,
            sort,
            search: params.search,
            limit: params.limit,
            after: params.cursor
        });

        // The list presenter shows a failed fetch from what the data source throws.
        if (result.isFail()) {
            throw result.error;
        }

        const mapped = result.value.data.map(entry => toReferenceEntry(entry, this.model));

        return {
            data: mapped,
            meta: result.value.meta
        };
    }

    protected override onQueryResult(data: CmsReferenceEntry[]): void {
        runInAction(() => {
            this.items = data;
        });
    }

    protected override onLoadMoreResult(data: CmsReferenceEntry[]): void {
        runInAction(() => {
            this.items = [...this.items, ...data];
        });
    }
}
