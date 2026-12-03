import { createAbstraction, type Result } from "@webiny/feature/api";
import type { FingerprintChange } from "~/api/features/BuildFingerprint/abstractions.js";
import type { GetMenuUseCase } from "~/api/features/GetMenu/abstractions.js";
import type { NavigationNodeIssues } from "~/api/domain/resolvedMenu.js";
import type { NavigationMenuBuildError } from "~/api/domain/NavigationMenuGroupOwner.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface GetMenuBuildStatusInput {
    menuId: string;
}

export interface MenuBuildLanguageStatus {
    menuId: string;
    language?: string;
    builtAt?: string;
    error?: NavigationMenuBuildError;
}

export interface MenuBuildStatus {
    /** The group owner is alive. */
    building: boolean;
    /** Not building and the latest request was not handled by a build. */
    outdated: boolean;
    slugConflict: boolean;
    /** Every menu of the group. */
    languages: MenuBuildLanguageStatus[];
    /** Of the requested menu's build; empty when it has none. */
    nodeIssues: NavigationNodeIssues;
    /** Code changes since the requested menu's build; empty without a build. */
    codeChanges: FingerprintChange[];
}

type IGetMenuBuildStatusError = GetMenuUseCase.Error | NavigationMenuPersistenceError;

export interface IGetMenuBuildStatusUseCase {
    execute(
        input: GetMenuBuildStatusInput
    ): Promise<Result<MenuBuildStatus, IGetMenuBuildStatusError>>;
}

export const GetMenuBuildStatusUseCase = createAbstraction<IGetMenuBuildStatusUseCase>(
    "NavigationMenus/GetMenuBuildStatusUseCase"
);

export namespace GetMenuBuildStatusUseCase {
    export type Interface = IGetMenuBuildStatusUseCase;
    export type Input = GetMenuBuildStatusInput;
    export type Output = MenuBuildStatus;
    export type Error = IGetMenuBuildStatusError;
}
