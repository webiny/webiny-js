import { makeAutoObservable } from "mobx";
import { when } from "mobx";
import { type IReactionDisposer } from "mobx";
import { FeatureFlagsService } from "@webiny/app-admin/features/featureFlags/abstractions.js";
import { TenantStorageListPresenter as PresenterAbstraction } from "./abstractions.js";
import { TenantStoragesRepository } from "./abstractions.js";
import { RootTenantId } from "@webiny/api-core/features/tenancy/TenantStorages/RootTenantId.js";
import { TenantStorageLabel } from "~/shared/TenantStorageLabel.js";
import { PER_TENANT_STORAGE_FLAG } from "~/shared/constants.js";

class TenantStorageListPresenterImpl implements PresenterAbstraction.Interface {
    private currentTenantId: string | null = null;
    private rootStorageLoad: IReactionDisposer | null = null;

    constructor(
        private repository: TenantStoragesRepository.Interface,
        private featureFlags: FeatureFlagsService.Interface
    ) {
        makeAutoObservable<TenantStorageListPresenterImpl, "rootStorageLoad">(this, {
            rootStorageLoad: false
        });
    }

    get vm(): PresenterAbstraction.ViewModel {
        return {
            loading: this.repository.isLoading(),
            // Root always runs on the default storage, whatever its record says.
            rootStorageLabel:
                this.showsRootStorage() && this.repository.getData() ? this.defaultLabel() : null
        };
    }

    init(): void {
        void this.repository.load();
    }

    initRootStorage(currentTenantId: string): void {
        this.currentTenantId = currentTenantId;
        if (this.rootStorageLoad) {
            return;
        }
        // `listStorages` answers only in root, with the flag on. The flags can arrive after the header
        // mounts: load as soon as the line applies.
        this.rootStorageLoad = when(
            () => this.showsRootStorage(),
            () => void this.repository.load()
        );
    }

    labelFor(tenantId: string, storage?: string | null): string {
        const data = this.repository.getData();
        if (!data) {
            return "";
        }
        // Root always runs on the default storage, whatever its record says.
        if (!storage || RootTenantId.isRoot(tenantId)) {
            return this.defaultLabel();
        }
        const known = data.storages.find(item => item.id === storage);
        // A storage the deploy no longer declares is named by its id.
        return known?.label ?? TenantStorageLabel.notConfigured(storage).toString();
    }

    private showsRootStorage(): boolean {
        if (this.currentTenantId === null || !RootTenantId.isRoot(this.currentTenantId)) {
            return false;
        }
        return this.featureFlags.getFlags().isEnabled(PER_TENANT_STORAGE_FLAG);
    }

    private defaultLabel(): string {
        const storages = this.repository.getData()?.storages ?? [];
        return storages.find(storage => storage.isDefault)?.label ?? "";
    }
}

export const TenantStorageListPresenter = PresenterAbstraction.createImplementation({
    implementation: TenantStorageListPresenterImpl,
    dependencies: [TenantStoragesRepository, FeatureFlagsService]
});
