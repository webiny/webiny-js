import { makeAutoObservable } from "mobx";
import {
    TenantStorageListPresenter as PresenterAbstraction,
    TenantStoragesRepository
} from "./abstractions.js";

const ROOT_TENANT_ID = "root";

class TenantStorageListPresenterImpl implements PresenterAbstraction.Interface {
    constructor(private repository: TenantStoragesRepository.Interface) {
        makeAutoObservable(this);
    }

    get vm(): PresenterAbstraction.ViewModel {
        const data = this.repository.getData();
        const storageLabels: Record<string, string> = {};
        for (const tenant of data?.tenants ?? []) {
            storageLabels[tenant.tenantId] = tenant.storageLabel;
        }
        return {
            loading: this.repository.isLoading(),
            // Root always runs on the default storage, whatever its record says.
            rootStorageLabel: data ? this.defaultLabel() : null,
            storageLabels
        };
    }

    init(): void {
        void this.repository.load();
    }

    labelFor(tenantId: string, pendingStorage?: string | null): string {
        const { storageLabels } = this.vm;
        if (tenantId === ROOT_TENANT_ID) {
            return this.vm.rootStorageLabel ?? "";
        }
        const installed = storageLabels[tenantId];
        if (installed) {
            return installed;
        }
        const storages = this.repository.getData()?.storages ?? [];
        const pending = pendingStorage
            ? storages.find(storage => storage.id === pendingStorage)
            : undefined;
        return pending?.label ?? pendingStorage ?? this.defaultLabel();
    }

    private defaultLabel(): string {
        const storages = this.repository.getData()?.storages ?? [];
        return storages.find(storage => storage.isDefault)?.label ?? "";
    }
}

export const TenantStorageListPresenter = PresenterAbstraction.createImplementation({
    implementation: TenantStorageListPresenterImpl,
    dependencies: [TenantStoragesRepository]
});
