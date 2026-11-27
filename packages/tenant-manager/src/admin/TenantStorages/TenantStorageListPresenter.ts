import { makeAutoObservable } from "mobx";
import {
    TenantStorageListPresenter as PresenterAbstraction,
    TenantStoragesRepository
} from "./abstractions.js";
import { RootTenantId } from "@webiny/api-core/features/tenancy/TenantStorages/RootTenantId.js";
import { TenantStorageLabel } from "~/shared/TenantStorageLabel.js";

class TenantStorageListPresenterImpl implements PresenterAbstraction.Interface {
    constructor(private repository: TenantStoragesRepository.Interface) {
        makeAutoObservable(this);
    }

    get vm(): PresenterAbstraction.ViewModel {
        return {
            loading: this.repository.isLoading(),
            // Root always runs on the default storage, whatever its record says.
            rootStorageLabel: this.repository.getData() ? this.defaultLabel() : null
        };
    }

    init(): void {
        void this.repository.load();
    }

    labelFor(tenantId: string, storage?: string | null): string {
        if (RootTenantId.isRoot(tenantId)) {
            return this.vm.rootStorageLabel ?? "";
        }
        const data = this.repository.getData();
        if (!data) {
            return "";
        }
        if (!storage) {
            return this.defaultLabel();
        }
        const known = data.storages.find(item => item.id === storage);
        // A storage the deploy no longer declares is named by its id.
        return known?.label ?? TenantStorageLabel.notConfigured(storage).toString();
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
