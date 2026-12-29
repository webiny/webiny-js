import { makeAutoObservable } from "mobx";
import { observable } from "mobx";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { ContentEntriesCacheProvider } from "@webiny/app-headless-cms/features/contentEntry/abstractions.js";
import { TenantMoveNotFoundError } from "~/admin/domain/errors.js";
import { TenantMove } from "~/admin/domain/TenantMove.js";
import type { TenantMoveSummary } from "~/admin/domain/TenantMove.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import { TenantMovesGateway } from "./abstractions.js";
import { TenantMovesRepository as RepositoryAbstraction } from "./abstractions.js";

class TenantMovesRepositoryImpl implements RepositoryAbstraction.Interface {
    private moves = observable.map<string, TenantMove>({}, { deep: false });

    constructor(
        private gateway: TenantMovesGateway.Interface,
        private cacheProvider: ContentEntriesCacheProvider.Interface
    ) {
        makeAutoObservable<this, "moves" | "gateway" | "cacheProvider">(this, {
            moves: false,
            gateway: false,
            cacheProvider: false
        });
    }

    getMove(tenantId: string): TenantMove | undefined {
        return this.moves.get(tenantId);
    }

    async load(tenantIds: string[]): RepositoryAbstraction.LoadReturn {
        let records: TenantMoveSummary[];
        try {
            records = await this.gateway.list(tenantIds);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
        this.applyAnswer(records);
        return Result.ok();
    }

    async start(tenantId: string, storage: string): RepositoryAbstraction.Return {
        return this.keep(() => this.gateway.start(tenantId, storage));
    }

    async retry({ tenantId, id }: TenantMove): RepositoryAbstraction.Return {
        return this.keep(() => this.gateway.retry(tenantId, id));
    }

    private applyAnswer(records: TenantMoveSummary[]): void {
        for (const record of records) {
            const answer = TenantMove.from(record);
            const known = this.moves.get(answer.tenantId);
            if (known && !known.isReplacedBy(answer)) {
                continue;
            }
            this.moves.set(answer.tenantId, answer);
            if (answer.isSwitched() && !known?.isSwitched()) {
                this.showStorage(answer);
            }
        }
    }

    private async keep(send: () => TenantMovesGateway.Return): RepositoryAbstraction.Return {
        let record: TenantMoveSummary | null;
        try {
            record = await send();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
        if (!record) {
            return Result.fail(new TenantMoveNotFoundError());
        }
        this.applyAnswer([record]);
        return Result.ok();
    }

    /* What the switch wrote to the tenant's entry, which the list was loaded without. */
    private showStorage({ tenantId, target }: TenantMove): void {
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

export const TenantMovesRepository = RepositoryAbstraction.createImplementation({
    implementation: TenantMovesRepositoryImpl,
    dependencies: [TenantMovesGateway, ContentEntriesCacheProvider]
});
