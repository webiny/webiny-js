import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { MenuCopyPreview } from "~/admin/domain/MenuCopyPreview.js";

export interface IPreviewMenuCopyGateway {
    execute(menuId: string, language: string): Promise<MenuCopyPreview>;
}

export const PreviewMenuCopyGateway = createAbstraction<IPreviewMenuCopyGateway>(
    "NavigationMenus/PreviewMenuCopyGateway"
);

export namespace PreviewMenuCopyGateway {
    export type Interface = IPreviewMenuCopyGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuCopyPreview>;
}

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
