import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotACopyError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";

export interface ISyncMenuCopyErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    notACopy: NavigationMenuNotACopyError;
    domain: DomainError;
}

type UseCaseError = ISyncMenuCopyErrors[keyof ISyncMenuCopyErrors];

export interface ISyncMenuCopyUseCase {
    execute(menuId: string): Promise<Result<void, UseCaseError>>;
}

export const SyncMenuCopyUseCase = createAbstraction<ISyncMenuCopyUseCase>(
    "NavigationMenus/SyncMenuCopyUseCase"
);

export namespace SyncMenuCopyUseCase {
    export type Interface = ISyncMenuCopyUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
