import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { TenantStoragesNotFoundError } from "~/admin/domain/errors.js";
import { TenantStoragesRepository as RepositoryAbstraction } from "./abstractions.js";
import { TenantStoragesGateway } from "./abstractions.js";
import { type TenantStoragesData } from "./abstractions.js";

class TenantStoragesRepositoryImpl implements RepositoryAbstraction.Interface {
    private data: TenantStoragesData | undefined = undefined;
    private error: RepositoryAbstraction.Error | undefined = undefined;
    private loading = false;
    private pending: RepositoryAbstraction.Return | undefined = undefined;

    constructor(private gateway: TenantStoragesGateway.Interface) {
        makeAutoObservable<this, "pending">(this, { pending: false });
    }

    getData(): TenantStoragesData | undefined {
        return this.data;
    }

    getError(): RepositoryAbstraction.Error | undefined {
        return this.error;
    }

    isLoading(): boolean {
        return this.loading;
    }

    load(): RepositoryAbstraction.Return {
        if (this.data) {
            return Promise.resolve(Result.ok(this.data));
        }
        if (!this.pending) {
            const pending = this.fetch().finally(() => {
                if (this.pending === pending) {
                    this.pending = undefined;
                }
            });
            this.pending = pending;
        }
        return this.pending;
    }

    private async fetch(): RepositoryAbstraction.Return {
        this.loading = true;

        let data: TenantStoragesData | null;
        try {
            data = await this.gateway.listStorages();
        } catch (error) {
            return this.fail(DomainError.from(error));
        }

        if (!data) {
            return this.fail(new TenantStoragesNotFoundError());
        }

        const storages = data;
        runInAction(() => {
            this.data = storages;
            this.error = undefined;
            this.loading = false;
        });
        return Result.ok(storages);
    }

    private fail(error: RepositoryAbstraction.Error) {
        runInAction(() => {
            this.error = error;
            this.loading = false;
        });
        return Result.fail(error);
    }
}

export const TenantStoragesRepository = RepositoryAbstraction.createImplementation({
    implementation: TenantStoragesRepositoryImpl,
    dependencies: [TenantStoragesGateway]
});
