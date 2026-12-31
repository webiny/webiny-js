import { makeAutoObservable } from "mobx";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { CurrentTenantRepository } from "~/admin/CurrentTenant/abstractions.js";
import { FollowedDataSync } from "~/admin/domain/FollowedDataSync.js";
import type { DataSyncRecord } from "~/shared/DataSyncRecord.js";
import { DataSyncGateway } from "./abstractions.js";
import { DataSyncRepository as RepositoryAbstraction } from "./abstractions.js";

class DataSyncRepositoryImpl implements RepositoryAbstraction.Interface {
    /* `null` until the first answer after the page was loaded. */
    private updated: FollowedDataSync | null = null;

    constructor(
        private gateway: DataSyncGateway.Interface,
        private currentTenant: CurrentTenantRepository.Interface
    ) {
        makeAutoObservable<this, "gateway" | "currentTenant">(this, {
            gateway: false,
            currentTenant: false
        });
    }

    getShown(): DataSyncRecord | null {
        return this.followed.getShown();
    }

    async load(): RepositoryAbstraction.Return {
        let answer: DataSyncRecord | null;
        try {
            answer = await this.gateway.get();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
        this.applyAnswer(answer);
        return Result.ok();
    }

    private get followed(): FollowedDataSync {
        const atPageLoad = this.currentTenant.getDataSyncAtPageLoad();
        return this.updated ?? FollowedDataSync.atPageLoad(atPageLoad);
    }

    private applyAnswer(answer: DataSyncRecord | null): void {
        this.updated = this.followed.after(answer);
    }
}

export const DataSyncRepository = RepositoryAbstraction.createImplementation({
    implementation: DataSyncRepositoryImpl,
    dependencies: [DataSyncGateway, CurrentTenantRepository]
});
