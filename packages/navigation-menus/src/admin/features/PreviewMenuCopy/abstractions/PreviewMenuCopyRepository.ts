import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { MenuCopyPreview } from "~/admin/domain/MenuCopyPreview.js";

export interface IPreviewMenuCopyRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    validation: NavigationMenuValidationError;
    domain: DomainError;
}

type RepositoryError = IPreviewMenuCopyRepositoryErrors[keyof IPreviewMenuCopyRepositoryErrors];

export interface IPreviewMenuCopyRepository {
    execute(menuId: string, language: string): Promise<Result<MenuCopyPreview, RepositoryError>>;
}

export const PreviewMenuCopyRepository = createAbstraction<IPreviewMenuCopyRepository>(
    "NavigationMenus/PreviewMenuCopyRepository"
);

export namespace PreviewMenuCopyRepository {
    export type Interface = IPreviewMenuCopyRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuCopyPreview, RepositoryError>>;
}
