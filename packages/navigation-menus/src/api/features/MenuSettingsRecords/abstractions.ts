import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuSettingsRecord } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuSettingsStorageInput } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

type IMenuSettingsRecordRepositoryError =
    | NavigationMenuPersistenceError
    | NavigationMenuNotFoundError;

export interface IMenuSettingsRecordRepository {
    get(
        menuId: string
    ): Promise<Result<NavigationMenuSettingsRecord | null, NavigationMenuPersistenceError>>;
    /** One batched get by ids; menus without a record are skipped. */
    getMany(
        menuIds: string[]
    ): Promise<Result<NavigationMenuSettingsRecord[], NavigationMenuPersistenceError>>;
    listByGroup(
        groupId: string
    ): Promise<Result<NavigationMenuSettingsRecord[], NavigationMenuPersistenceError>>;
    listByMenuIds(
        menuIds: string[]
    ): Promise<Result<NavigationMenuSettingsRecord[], NavigationMenuPersistenceError>>;
    /** Latest records whose `editorWatchIds` contain one of the given ids exactly. */
    listByWatchIds(
        watchIds: string[]
    ): Promise<Result<NavigationMenuSettingsRecord[], NavigationMenuPersistenceError>>;
    create(
        record: NavigationMenuSettingsRecord
    ): Promise<Result<NavigationMenuSettingsRecord, NavigationMenuPersistenceError>>;
    /** undefined = not updated, null = clear. */
    update(
        menuId: string,
        patch: NavigationMenuSettingsStorageInput
    ): Promise<Result<NavigationMenuSettingsRecord, IMenuSettingsRecordRepositoryError>>;
    delete(menuId: string): Promise<Result<void, IMenuSettingsRecordRepositoryError>>;
}

export const MenuSettingsRecordRepository = createAbstraction<IMenuSettingsRecordRepository>(
    "NavigationMenus/MenuSettingsRecordRepository"
);

export namespace MenuSettingsRecordRepository {
    export type Interface = IMenuSettingsRecordRepository;
    export type Error = IMenuSettingsRecordRepositoryError;
}
