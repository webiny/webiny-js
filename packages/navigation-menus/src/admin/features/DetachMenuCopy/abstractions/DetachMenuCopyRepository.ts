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

export interface IDetachMenuCopyRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    notACopy: NavigationMenuNotACopyError;
    slugTaken: NavigationMenuSlugTakenError;
    duplicating: NavigationMenuDuplicatingError;
    validation: NavigationMenuValidationError;
    domain: DomainError;
}

type RepositoryError = IDetachMenuCopyRepositoryErrors[keyof IDetachMenuCopyRepositoryErrors];

export interface IDetachMenuCopyRepository {
    execute(menuId: string, slug: string): Promise<Result<MenuGroupData, RepositoryError>>;
}

export const DetachMenuCopyRepository = createAbstraction<IDetachMenuCopyRepository>(
    "NavigationMenus/DetachMenuCopyRepository"
);

export namespace DetachMenuCopyRepository {
    export type Interface = IDetachMenuCopyRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuGroupData, RepositoryError>>;
}
