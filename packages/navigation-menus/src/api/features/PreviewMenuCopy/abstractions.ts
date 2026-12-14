import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";

export interface PreviewMenuCopyInput {
    menuId: string;
    language: string;
}

export interface MenuCopyPreview {
    nodes: number;
    mapped: number;
    missingTranslation: number;
    needsTranslation: number;
    languageTaken: boolean;
}

type IPreviewMenuCopyError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuValidationError
    | NavigationMenuNotFoundError
    | NavigationMenuPersistenceError;

export interface IPreviewMenuCopyUseCase {
    execute(input: PreviewMenuCopyInput): Promise<Result<MenuCopyPreview, IPreviewMenuCopyError>>;
}

export const PreviewMenuCopyUseCase = createAbstraction<IPreviewMenuCopyUseCase>(
    "NavigationMenus/PreviewMenuCopyUseCase"
);

export namespace PreviewMenuCopyUseCase {
    export type Interface = IPreviewMenuCopyUseCase;
    export type Input = PreviewMenuCopyInput;
    export type Error = IPreviewMenuCopyError;
}
