import { makeAutoObservable } from "mobx";
import { observable } from "mobx";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { ContentEntriesCacheProvider } from "@webiny/app-headless-cms/features/contentEntry/abstractions.js";
import { StorageCopyNotFoundError } from "~/admin/domain/errors.js";
import { StorageCopy } from "~/admin/domain/StorageCopy.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import type { StorageCopyRecord } from "~/shared/StorageCopyRecord.js";
import { StorageCopiesGateway } from "./abstractions.js";
import { StorageCopiesRepository as RepositoryAbstraction } from "./abstractions.js";

class StorageCopiesRepositoryImpl implements RepositoryAbstraction.Interface {
    private copies = observable.map<string, StorageCopy>({}, { deep: false });

    constructor(
        private gateway: StorageCopiesGateway.Interface,
        private cacheProvider: ContentEntriesCacheProvider.Interface
    ) {
        makeAutoObservable<this, "copies" | "gateway" | "cacheProvider">(this, {
            copies: false,
            gateway: false,
            cacheProvider: false
        });
    }

    getCopy(tenantId: string): StorageCopy | undefined {
        return this.copies.get(tenantId);
    }

    async load(tenantIds: string[]): RepositoryAbstraction.LoadReturn {
        let records: StorageCopyRecord[];
        try {
            records = await this.gateway.list(tenantIds);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
        this.applyAnswer(records);
        return Result.ok();
    }

    async start(tenantId: string, storage: string): RepositoryAbstraction.Return {
        let record: StorageCopyRecord | null;
        try {
            record = await this.gateway.start(tenantId, storage);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
        return this.keep(record);
    }

    async switchTo(copy: StorageCopy): RepositoryAbstraction.Return {
        let record: StorageCopyRecord | null;
        try {
            record = await this.gateway.switchTo(copy.tenantId, copy.id);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        const switched = this.keep(record);
        if (switched.isOk()) {
            this.showStorage(switched.value);
        }
        return switched;
    }

    private applyAnswer(records: StorageCopyRecord[]): void {
        for (const record of records) {
            const answer = StorageCopy.from(record);
            const known = this.copies.get(answer.tenantId);
            if (known && !known.isReplacedBy(answer)) {
                continue;
            }
            this.copies.set(answer.tenantId, answer);
            // Switched elsewhere, or the answer to the switch got lost. One seen for the first time
            // changes nothing: the list was only just loaded, and names the storage itself.
            if (known && answer.isUsed()) {
                this.showStorage(answer);
            }
        }
    }

    private keep(
        record: StorageCopyRecord | null
    ): Result<StorageCopy, RepositoryAbstraction.Error> {
        if (!record) {
            return Result.fail(new StorageCopyNotFoundError());
        }
        const copy = StorageCopy.from(record);
        this.copies.set(copy.tenantId, copy);
        return Result.ok(copy);
    }

    /* What the switch wrote to the tenant's entry, so the Storage column shows it. */
    private showStorage({ tenantId, target }: StorageCopy): void {
        const cache = this.cacheProvider.get(TENANT_MODEL_ID);
        cache.updateItems(item => {
            if (item.entryId !== tenantId) {
                return item;
            }
            const extensions = { ...item.values.extensions, storage: target };
            return { ...item, values: { ...item.values, extensions } };
        });
    }
}

export const StorageCopiesRepository = RepositoryAbstraction.createImplementation({
    implementation: StorageCopiesRepositoryImpl,
    dependencies: [StorageCopiesGateway, ContentEntriesCacheProvider]
});
