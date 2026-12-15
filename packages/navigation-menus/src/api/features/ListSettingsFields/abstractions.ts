import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";

export interface SettingsFieldInfo {
    key: string;
    label: string;
    group: string;
    description?: string;
}

type IListSettingsFieldsError = NavigationMenuNotAuthorizedError;

export interface IListSettingsFieldsUseCase {
    execute(): Promise<Result<SettingsFieldInfo[], IListSettingsFieldsError>>;
}

export const ListSettingsFieldsUseCase = createAbstraction<IListSettingsFieldsUseCase>(
    "NavigationMenus/ListSettingsFieldsUseCase"
);

export namespace ListSettingsFieldsUseCase {
    export type Interface = IListSettingsFieldsUseCase;
    export type Output = SettingsFieldInfo[];
    export type Error = IListSettingsFieldsError;
}
