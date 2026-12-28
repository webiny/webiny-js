import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { ListNodePreview } from "~/admin/domain/ListNodePreview.js";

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
