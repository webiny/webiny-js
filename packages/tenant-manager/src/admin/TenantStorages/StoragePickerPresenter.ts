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
            // The API lists no retired storage: a new tenant can't be placed on one.
            options: storages.map(storage => ({ value: storage.id, label: storage.label })),
            defaultValue: defaultStorage?.id ?? null,
            error: this.repository.getError()?.message ?? null
        };
    }

    init(): void {
        void this.repository.load();
    }

    labelOf(value: string | null | undefined): string {
        const { options, defaultValue } = this.vm;
        const id = value || defaultValue;
        if (!id) {
            return "";
        }
        return options.find(option => option.value === id)?.label ?? id;
    }
}

export const StoragePickerPresenter = PresenterAbstraction.createImplementation({
    implementation: StoragePickerPresenterImpl,
    dependencies: [TenantStoragesRepository]
});
