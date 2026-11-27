import { makeAutoObservable, runInAction } from "mobx";
import {
    TenantStoragesRepository as RepositoryAbstraction,
    TenantStoragesGateway,
    type TenantStoragesData
} from "./abstractions.js";

class TenantStoragesRepositoryImpl implements RepositoryAbstraction.Interface {
    private data: TenantStoragesData | undefined = undefined;
    private error: Error | undefined = undefined;
    private loading = false;
    private pending: Promise<void> | undefined = undefined;

    constructor(private gateway: TenantStoragesGateway.Interface) {
        makeAutoObservable<this, "pending">(this, { pending: false });
    }

    getData(): TenantStoragesData | undefined {
        return this.data;
    }

    getError(): Error | undefined {
        return this.error;
    }

    isLoading(): boolean {
        return this.loading;
    }

    load(): Promise<void> {
        if (this.data) {
            return Promise.resolve();
        }
        return this.fetch();
    }

    reload(): Promise<void> {
        if (!this.data && !this.pending) {
            // Nothing shows the storages yet: the first `load()` gets fresh ones.
            return Promise.resolve();
        }
        return this.fetch(true);
    }

    private fetch(force = false): Promise<void> {
        if (this.pending && !force) {
            return this.pending;
        }
        this.loading = true;
        const run = this.gateway.listStorages().then(
            data => {
                runInAction(() => {
                    this.data = data;
                    this.error = undefined;
                    this.loading = false;
                });
            },
            error => {
                runInAction(() => {
                    this.error = error instanceof Error ? error : new Error(String(error));
                    this.loading = false;
                });
            }
        );
        const tracked: Promise<void> = run.finally(() => {
            if (this.pending === tracked) {
                this.pending = undefined;
            }
        });
        this.pending = tracked;
        return tracked;
    }
}

export const TenantStoragesRepository = RepositoryAbstraction.createImplementation({
    implementation: TenantStoragesRepositoryImpl,
    dependencies: [TenantStoragesGateway]
});
