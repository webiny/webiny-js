import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { SettingPlaceholder } from "~/admin/domain/settings/SettingPlaceholder.js";

export interface IListSettingPlaceholdersRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError =
    IListSettingPlaceholdersRepositoryErrors[keyof IListSettingPlaceholdersRepositoryErrors];

export interface IListSettingPlaceholdersRepository {
    execute(
        key: string,
        context: Record<string, unknown> | null
    ): Promise<Result<SettingPlaceholder[], RepositoryError>>;
}

export const ListSettingPlaceholdersRepository =
    createAbstraction<IListSettingPlaceholdersRepository>(
        "NavigationMenus/ListSettingPlaceholdersRepository"
    );

export namespace ListSettingPlaceholdersRepository {
    export type Interface = IListSettingPlaceholdersRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<SettingPlaceholder[], RepositoryError>>;
}
