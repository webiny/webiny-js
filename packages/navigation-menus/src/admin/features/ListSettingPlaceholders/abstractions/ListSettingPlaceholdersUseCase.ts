import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { SettingPlaceholder } from "~/admin/domain/settings/SettingPlaceholder.js";

export interface IListSettingPlaceholdersErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListSettingPlaceholdersErrors[keyof IListSettingPlaceholdersErrors];

export interface IListSettingPlaceholdersUseCase {
    execute(
        key: string,
        context: Record<string, unknown> | null
    ): Promise<Result<SettingPlaceholder[], UseCaseError>>;
}

export const ListSettingPlaceholdersUseCase = createAbstraction<IListSettingPlaceholdersUseCase>(
    "NavigationMenus/ListSettingPlaceholdersUseCase"
);

export namespace ListSettingPlaceholdersUseCase {
    export type Interface = IListSettingPlaceholdersUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<SettingPlaceholder[], UseCaseError>>;
}
