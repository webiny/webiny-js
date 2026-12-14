import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { ListNodePreview } from "~/admin/domain/ListNodePreview.js";

export interface IPreviewListNodesGateway {
    execute(menuId: string, nodes: EditorNode[]): Promise<ListNodePreview[]>;
}

export const PreviewListNodesGateway = createAbstraction<IPreviewListNodesGateway>(
    "NavigationMenus/PreviewListNodesGateway"
);

export namespace PreviewListNodesGateway {
    export type Interface = IPreviewListNodesGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<ListNodePreview[]>;
}

export interface IPreviewListNodesRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    validation: NavigationMenuValidationError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError = IPreviewListNodesRepositoryErrors[keyof IPreviewListNodesRepositoryErrors];

export interface IPreviewListNodesRepository {
    execute(
        menuId: string,
        nodes: EditorNode[]
    ): Promise<Result<ListNodePreview[], RepositoryError>>;
}

export const PreviewListNodesRepository = createAbstraction<IPreviewListNodesRepository>(
    "NavigationMenus/PreviewListNodesRepository"
);

export namespace PreviewListNodesRepository {
    export type Interface = IPreviewListNodesRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<ListNodePreview[], RepositoryError>>;
}

export interface IPreviewListNodesErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    validation: NavigationMenuValidationError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = IPreviewListNodesErrors[keyof IPreviewListNodesErrors];

export interface IPreviewListNodesUseCase {
    execute(menuId: string, nodes: EditorNode[]): Promise<Result<ListNodePreview[], UseCaseError>>;
}

export const PreviewListNodesUseCase = createAbstraction<IPreviewListNodesUseCase>(
    "NavigationMenus/PreviewListNodesUseCase"
);

export namespace PreviewListNodesUseCase {
    export type Interface = IPreviewListNodesUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ListNodePreview[], UseCaseError>>;
}
