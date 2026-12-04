import { createAbstraction, type Result } from "@webiny/feature/api";
import type {
    NavigationMenuNotAuthorizedError,
    NavigationMenuNotFoundError,
    NavigationMenuPersistenceError,
    NavigationMenuValidationError
} from "~/api/domain/errors.js";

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
