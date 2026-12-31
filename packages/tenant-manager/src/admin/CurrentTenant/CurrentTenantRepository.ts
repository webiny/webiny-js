import { makeAutoObservable, runInAction } from "mobx";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { TenantNotFoundError } from "~/admin/domain/errors.js";
import {
    CurrentTenantRepository as RepositoryAbstraction,
    CurrentTenantGateway
} from "./abstractions.js";
import type { DataSyncRecord } from "~/shared/DataSyncRecord.js";
import type { Tenant } from "../../shared/Tenant.js";

class CurrentTenantRepositoryImpl implements RepositoryAbstraction.Interface {
    private tenant: Tenant | undefined = undefined;
    private dataSyncPossible = false;
    private dataSyncAtPageLoad: DataSyncRecord | null | undefined = undefined;
    private error: RepositoryAbstraction.Error | undefined = undefined;

    constructor(private gateway: CurrentTenantGateway.Interface) {
        makeAutoObservable(this);
    }

    getTenant(): Tenant | undefined {
        return this.tenant;
    }

    isDataSyncPossible(): boolean {
        return this.dataSyncPossible;
    }

    getDataSyncAtPageLoad(): DataSyncRecord | null | undefined {
        return this.dataSyncAtPageLoad;
    }

    getError(): RepositoryAbstraction.Error | undefined {
        return this.error;
    }

    async loadTenant(): RepositoryAbstraction.Return {
        if (this.tenant) {
            return Result.ok(this.tenant);
        }

        let loaded: CurrentTenantGateway.LoadedTenant | null;
        try {
            loaded = await this.gateway.getTenant();
        } catch (error) {
            return this.fail(DomainError.from(error));
        }

        if (!loaded) {
            return this.fail(new TenantNotFoundError());
        }

        const { tenant, isDataSyncPossible, dataSync } = loaded;
        runInAction(() => {
            this.tenant = tenant;
            this.dataSyncPossible = isDataSyncPossible;
            this.dataSyncAtPageLoad = dataSync;
            this.error = undefined;
        });
        return Result.ok(tenant);
    }

    private fail(error: RepositoryAbstraction.Error) {
        runInAction(() => {
            this.error = error;
        });
        return Result.fail(error);
    }
}

export const CurrentTenantRepository = RepositoryAbstraction.createImplementation({
    implementation: CurrentTenantRepositoryImpl,
    dependencies: [CurrentTenantGateway]
});
