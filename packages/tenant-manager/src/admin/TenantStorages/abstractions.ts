import { createAbstraction } from "@webiny/feature/admin";

/** A storage of the deploy. */
export interface TenantStorageOption {
    id: string;
    label: string;
    type: string;
    isDefault: boolean;
    /** Its tenants keep running on it; no new tenant can be placed on it. */
    retired: boolean;
}

export interface TenantStoragesData {
    /** The default storage first, then the declared ones, retired ones included. */
    storages: TenantStorageOption[];
}

// Gateway
export interface ITenantStoragesGateway {
    listStorages(): Promise<TenantStoragesData>;
}

export const TenantStoragesGateway =
    createAbstraction<ITenantStoragesGateway>("TenantStoragesGateway");

export namespace TenantStoragesGateway {
    export type Interface = ITenantStoragesGateway;
}

// Repository
/** The storages, loaded once and shared by the picker and the Storage column. */
export interface ITenantStoragesRepository {
    getData(): TenantStoragesData | undefined;
    getError(): Error | undefined;
    isLoading(): boolean;
    /** Loads the storages, once; later calls wait for the same load. */
    load(): Promise<void>;
}

export const TenantStoragesRepository = createAbstraction<ITenantStoragesRepository>(
    "TenantStoragesRepository"
);

export namespace TenantStoragesRepository {
    export type Interface = ITenantStoragesRepository;
}

// The storage picker
export interface IStoragePickerOption {
    value: string;
    label: string;
}

export interface IStoragePickerVm {
    loading: boolean;
    options: IStoragePickerOption[];
    /** The storage a new tenant starts on: the default storage. */
    defaultValue: string | null;
    error: string | null;
}

export interface IStoragePickerPresenter {
    vm: IStoragePickerVm;
    init(): void;
    /**
     * What the picker shows for a field value. A new entry has none: it gets the default storage.
     * A value it doesn't offer (a retired storage, on an installed tenant) is still named.
     */
    labelOf(value: string | null | undefined): string;
    /**
     * The options for a field value: the storages a new tenant can go on, plus the field's own
     * storage when it isn't one of them (a retired storage, on an installed tenant).
     */
    optionsFor(value: unknown): IStoragePickerOption[];
    /** The option the picker shows as selected: the field's storage, else the default one. */
    selectedValue(value: unknown): string;
    /**
     * The storage to set on a field that has none yet (a new tenant starts on the default storage),
     * or `null` when there's nothing to set: it has one, it's disabled, or the storages aren't loaded.
     */
    valueToPreselect(value: unknown, disabled?: boolean): string | null;
}

export const StoragePickerPresenter =
    createAbstraction<IStoragePickerPresenter>("StoragePickerPresenter");

export namespace StoragePickerPresenter {
    export type Interface = IStoragePickerPresenter;
    export type ViewModel = IStoragePickerVm;
    export type Option = IStoragePickerOption;
}

// The Storage column, and root's line above the tenant list
export interface ITenantStorageListVm {
    loading: boolean;
    /** Root's storage: always the default one. */
    rootStorageLabel: string | null;
}

export interface ITenantStorageListPresenter {
    vm: ITenantStorageListVm;
    init(): void;
    /**
     * A tenant's storage, from its entry's `extensions.storage`: the storage it was installed on
     * (install writes it), or the one it will be installed on. None: the default storage.
     */
    labelFor(tenantId: string, storage?: string | null): string;
}

export const TenantStorageListPresenter = createAbstraction<ITenantStorageListPresenter>(
    "TenantStorageListPresenter"
);

export namespace TenantStorageListPresenter {
    export type Interface = ITenantStorageListPresenter;
    export type ViewModel = ITenantStorageListVm;
}
