import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotACopyError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";

export interface ISyncMenuCopyRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    notACopy: NavigationMenuNotACopyError;
    domain: DomainError;
}

type RepositoryError = ISyncMenuCopyRepositoryErrors[keyof ISyncMenuCopyRepositoryErrors];

export interface ISyncMenuCopyRepository {
    execute(menuId: string): Promise<Result<void, RepositoryError>>;
}

export const SyncMenuCopyRepository = createAbstraction<ISyncMenuCopyRepository>(
    "NavigationMenus/SyncMenuCopyRepository"
);

export namespace SyncMenuCopyRepository {
    export type Interface = ISyncMenuCopyRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}
