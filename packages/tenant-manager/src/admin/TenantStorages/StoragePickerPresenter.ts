import { makeAutoObservable } from "mobx";
import {
    StoragePickerPresenter as PresenterAbstraction,
    TenantStoragesRepository
} from "./abstractions.js";

class StoragePickerPresenterImpl implements PresenterAbstraction.Interface {
    constructor(private repository: TenantStoragesRepository.Interface) {
        makeAutoObservable(this);
    }

    get vm(): PresenterAbstraction.ViewModel {
        const storages = this.repository.getData()?.storages ?? [];
        const defaultStorage = storages.find(storage => storage.isDefault);
        return {
            loading: this.repository.isLoading(),
            // A new tenant can't be placed on a retired storage.
            options: storages
                .filter(storage => !storage.retired)
                .map(storage => ({ value: storage.id, label: storage.label })),
            defaultValue: defaultStorage?.id ?? null,
            error: this.repository.getError()?.message ?? null
        };
    }

    init(): void {
        void this.repository.load();
    }

    labelOf(value: string | null | undefined): string {
        const id = value || this.vm.defaultValue;
        if (!id) {
            return "";
        }
        const storages = this.repository.getData()?.storages ?? [];
        return storages.find(storage => storage.id === id)?.label ?? id;
    }

    optionsFor(value: unknown): PresenterAbstraction.Option[] {
        const options = this.vm.options;
        const storage = storageOf(value);
        if (!storage || options.some(option => option.value === storage)) {
            return options;
        }
        return [...options, { value: storage, label: this.labelOf(storage) }];
    }

    selectedValue(value: unknown): string {
        return storageOf(value) ?? this.vm.defaultValue ?? "";
    }

    valueToPreselect(value: unknown, disabled?: boolean): string | null {
        if (storageOf(value) || disabled) {
            return null;
        }
        return this.vm.defaultValue;
    }
}

/** The storage a field value names: a non-empty string. */
function storageOf(value: unknown): string | null {
    return typeof value === "string" && value ? value : null;
}

export const StoragePickerPresenter = PresenterAbstraction.createImplementation({
    implementation: StoragePickerPresenterImpl,
    dependencies: [TenantStoragesRepository]
});
