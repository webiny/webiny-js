import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuDuplicatingError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotACopyError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuSlugTakenError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";

export interface IDetachMenuCopyErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    notACopy: NavigationMenuNotACopyError;
    slugTaken: NavigationMenuSlugTakenError;
    duplicating: NavigationMenuDuplicatingError;
    validation: NavigationMenuValidationError;
    domain: DomainError;
}

type UseCaseError = IDetachMenuCopyErrors[keyof IDetachMenuCopyErrors];

export interface IDetachMenuCopyUseCase {
    execute(menuId: string, slug: string): Promise<Result<MenuGroupData, UseCaseError>>;
}

export const DetachMenuCopyUseCase = createAbstraction<IDetachMenuCopyUseCase>(
    "NavigationMenus/DetachMenuCopyUseCase"
);

export namespace DetachMenuCopyUseCase {
    export type Interface = IDetachMenuCopyUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuGroupData, UseCaseError>>;
}
