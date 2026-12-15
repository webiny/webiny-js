import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { UrlTemplateWarning } from "~/api/contracts/index.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";

export interface ListSettingPlaceholdersInput {
    key: string;
    context?: unknown;
}

export interface SettingPlaceholderInfo {
    key: string;
    label: string;
    kind: "text" | "date";
    uniquePerEntry: boolean;
    warning: UrlTemplateWarning | null;
}

/** A throw from the field's `placeholders` is returned as the error. */
type IListSettingPlaceholdersError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuNotFoundError
    | Error;

export interface IListSettingPlaceholdersUseCase {
    execute(
        input: ListSettingPlaceholdersInput
    ): Promise<Result<SettingPlaceholderInfo[], IListSettingPlaceholdersError>>;
}

export const ListSettingPlaceholdersUseCase = createAbstraction<IListSettingPlaceholdersUseCase>(
    "NavigationMenus/ListSettingPlaceholdersUseCase"
);

export namespace ListSettingPlaceholdersUseCase {
    export type Interface = IListSettingPlaceholdersUseCase;
    export type Input = ListSettingPlaceholdersInput;
    export type Output = SettingPlaceholderInfo[];
    export type Error = IListSettingPlaceholdersError;
}
