import { makeAutoObservable } from "mobx";
import {
    TenantStorageListPresenter as PresenterAbstraction,
    TenantStoragesRepository
} from "./abstractions.js";
import { RootTenantId } from "@webiny/api-core/features/tenancy/TenantStorages/RootTenantId.js";
import { TenantStorageChoice } from "~/shared/TenantStorageChoice.js";
import { TenantStorageLabel } from "~/shared/TenantStorageLabel.js";

const NOT_SELECTED = "Not selected";

class TenantStorageListPresenterImpl implements PresenterAbstraction.Interface {
    private currentTenantId: string | null = null;

    constructor(private repository: TenantStoragesRepository.Interface) {
        makeAutoObservable(this);
    }

    get vm(): PresenterAbstraction.ViewModel {
        const hasStorageChoice = this.hasStorageChoice();
        return {
            loading: this.repository.isLoading(),
            hasStorageChoice,
            // Root always runs on the default storage, whatever its record says.
            rootStorageLabel: hasStorageChoice && this.isInRoot() ? this.defaultLabel() : null
        };
    }

    init(): void {
        void this.repository.load();
    }

    initRootStorage(currentTenantId: string): void {
        this.currentTenantId = currentTenantId;
        // The API lists the storages only in root.
        if (this.isInRoot()) {
            this.init();
        }
    }

    labelFor(tenant: PresenterAbstraction.Tenant): string {
        const data = this.repository.getData();
        if (!data) {
            return "";
        }
        if (RootTenantId.isRoot(tenant.id)) {
            return this.defaultLabel();
        }
        const { storage } = tenant;
        if (!storage) {
            return tenant.isInstalled ? "" : NOT_SELECTED;
        }
        const known = data.storages.find(item => item.id === storage);
        // A storage the deploy no longer declares is named by its id.
        return known?.label ?? TenantStorageLabel.notConfigured(storage).toString();
    }

    private hasStorageChoice(): boolean {
        const storages = this.repository.getData()?.storages ?? [];
        return TenantStorageChoice.among(storages).isNeeded();
    }

    private isInRoot(): boolean {
        return this.currentTenantId !== null && RootTenantId.isRoot(this.currentTenantId);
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
