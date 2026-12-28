import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import { UnrecognisedRecords } from "@webiny/api-core/domain/tenancy/UnrecognisedRecords.js";
import { DateFormatter } from "@webiny/app-admin/features/dateFormatter/abstractions.js";
import { DeclaredStorages } from "~/admin/domain/DeclaredStorages.js";
import type { StorageCopy } from "~/admin/domain/StorageCopy.js";
import { TenantStoragesRepository } from "~/admin/TenantStorages/abstractions.js";
import type { TenantEntry } from "~/admin/types.js";
import { Tenant } from "~/shared/Tenant.js";
import { StorageCopiesRepository } from "./abstractions.js";
import { SwitchStoragePresenter as PresenterAbstraction } from "./abstractions.js";

interface Confirmation {
    tenant: Tenant;
    /* The one shown when the dialog opened: a newer one must not be switched to unseen. */
    copy: StorageCopy;
}

const CLOSED: PresenterAbstraction.ViewModel = {
    open: false,
    title: "",
    copiedOn: "",
    source: "",
    target: "",
    unrecognised: null,
    missingModels: null,
    error: null,
    submitting: false
};

class SwitchStoragePresenterImpl implements PresenterAbstraction.Interface {
    private confirmation: Confirmation | null = null;
    private error: string | null = null;
    private submitting = false;

    constructor(
        private copies: StorageCopiesRepository.Interface,
        private storages: TenantStoragesRepository.Interface,
        private dateFormatter: DateFormatter.Interface
    ) {
        makeAutoObservable<this, "copies" | "storages" | "dateFormatter" | "confirmation">(this, {
            copies: false,
            storages: false,
            dateFormatter: false,
            confirmation: observableRef
        });
    }

    get vm(): PresenterAbstraction.ViewModel {
        if (!this.confirmation) {
            return CLOSED;
        }
        const { tenant, copy } = this.confirmation;
        const declared = DeclaredStorages.from(this.storages.getData()?.storages ?? []);
        const target = declared.labelOf(copy.target);
        return {
            open: true,
            title: `Switch "${tenant.values.name}" to ${target}?`,
            copiedOn: this.dateFormatter.format(copy.startedOn),
            source: declared.labelOf(copy.source),
            target,
            unrecognised: this.unrecognised,
            missingModels: copy.report?.missingModels.join(", ") || null,
            error: this.error,
            submitting: this.submitting
        };
    }

    open(entry: TenantEntry): void {
        this.close();
        const tenant = Tenant.from({ id: entry.entryId, values: entry.values });
        const copy = this.copies.getCopy(tenant.id);
        if (copy?.isWaitingForSwitch()) {
            this.confirmation = { tenant, copy };
        }
    }

    async submit(): Promise<void> {
        if (!this.confirmation || this.submitting) {
            return;
        }

        const { copy } = this.confirmation;
        this.submitting = true;
        this.error = null;
        const result = await this.copies.switchTo(copy);
        if (result.isOk()) {
            this.close();
            return;
        }
        this.fail(result.error.message);
        // Someone else may have copied or switched it meanwhile.
        await this.copies.load([copy.tenantId]);
    }

    close(): void {
        this.confirmation = null;
        this.error = null;
        this.submitting = false;
    }

    private get unrecognised() {
        const report = this.confirmation?.copy.report;
        if (!report) {
            return null;
        }
        const records = UnrecognisedRecords.from(report.unrecognised);
        if (records.isEmpty()) {
            return null;
        }
        const { count, examples } = records.toData();
        const hidden = records.countBeyondExamples();
        return {
            summary:
                count === 1 ? "1 record isn't in the copy" : `${count} records aren't in the copy`,
            examples,
            more: hidden > 0 ? `and ${hidden} more` : null
        };
    }

    private fail(message: string): void {
        this.error = message;
        this.submitting = false;
    }
}

export const SwitchStoragePresenter = PresenterAbstraction.createImplementation({
    implementation: SwitchStoragePresenterImpl,
    dependencies: [StorageCopiesRepository, TenantStoragesRepository, DateFormatter]
});
