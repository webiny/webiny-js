import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { ListNodePreview } from "~/admin/domain/ListNodePreview.js";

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
