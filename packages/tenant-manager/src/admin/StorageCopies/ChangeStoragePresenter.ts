import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import { DeclaredStorages } from "~/admin/domain/DeclaredStorages.js";
import { TenantStoragesRepository } from "~/admin/TenantStorages/abstractions.js";
import type { TenantEntry } from "~/admin/types.js";
import { Tenant } from "~/shared/Tenant.js";
import { ChangeStoragePresenter as PresenterAbstraction } from "./abstractions.js";
import { StorageCopiesRepository } from "./abstractions.js";

class ChangeStoragePresenterImpl implements PresenterAbstraction.Interface {
    private tenant: Tenant | null = null;
    private selected: string | null = null;
    private error: string | null = null;
    private submitting = false;

    constructor(
        private copies: StorageCopiesRepository.Interface,
        private storages: TenantStoragesRepository.Interface
    ) {
        makeAutoObservable<this, "copies" | "storages" | "tenant">(this, {
            copies: false,
            storages: false,
            tenant: observableRef
        });
    }

    get vm(): PresenterAbstraction.ViewModel {
        return {
            open: this.tenant !== null,
            title: `Change the storage of "${this.tenant?.values.name ?? ""}"`,
            targets: this.targets,
            selected: this.selected,
            lastFailure: this.lastCopy?.getFailure() ?? null,
            error: this.error,
            submitting: this.submitting,
            canSubmit: this.selected !== null && !this.submitting
        };
    }

    open(entry: TenantEntry): void {
        this.close();
        this.tenant = Tenant.from({ id: entry.entryId, values: entry.values });

        const values = this.targets.map(target => target.value);
        const lastTarget = this.lastCopy?.target;
        if (lastTarget && values.includes(lastTarget)) {
            this.selected = lastTarget;
        } else if (values.length === 1) {
            this.selected = values[0];
        }
    }

    select(storage: string): void {
        this.selected = storage;
        this.error = null;
    }

    async submit(): Promise<void> {
        const { tenant, selected } = this;
        if (!tenant || !selected || this.submitting) {
            return;
        }

        this.submitting = true;
        this.error = null;
        const result = await this.copies.start(tenant.id, selected);
        if (result.isOk()) {
            this.close();
            return;
        }
        this.fail(result.error.message);
        // Someone else may have copied or switched it meanwhile.
        await this.copies.load([tenant.id]);
    }

    close(): void {
        this.tenant = null;
        this.selected = null;
        this.error = null;
        this.submitting = false;
    }

    private get targets() {
        if (!this.tenant) {
            return [];
        }
        const declared = DeclaredStorages.from(this.storages.getData()?.storages ?? []);
        return declared
            .listTargetsFor(this.tenant)
            .map(storage => ({ value: storage.id, label: storage.label }));
    }

    private get lastCopy() {
        return this.tenant ? this.copies.getCopy(this.tenant.id) : undefined;
    }

    private fail(message: string): void {
        this.error = message;
        this.submitting = false;
    }
}

export const ChangeStoragePresenter = PresenterAbstraction.createImplementation({
    implementation: ChangeStoragePresenterImpl,
    dependencies: [StorageCopiesRepository, TenantStoragesRepository]
});
