import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { MenuCopyPreview } from "~/admin/domain/MenuCopyPreview.js";

export interface IPreviewMenuCopyErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    validation: NavigationMenuValidationError;
    domain: DomainError;
}

type UseCaseError = IPreviewMenuCopyErrors[keyof IPreviewMenuCopyErrors];

export interface IPreviewMenuCopyUseCase {
    execute(menuId: string, language: string): Promise<Result<MenuCopyPreview, UseCaseError>>;
}

export const PreviewMenuCopyUseCase = createAbstraction<IPreviewMenuCopyUseCase>(
    "NavigationMenus/PreviewMenuCopyUseCase"
);

export namespace PreviewMenuCopyUseCase {
    export type Interface = IPreviewMenuCopyUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuCopyPreview, UseCaseError>>;
}
