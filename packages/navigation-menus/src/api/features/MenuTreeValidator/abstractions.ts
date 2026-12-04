import { createAbstraction } from "@webiny/feature/api";
import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";
import type { NavigationMenuValidationIssue } from "~/api/domain/errors.js";

/** "structure" checks only shape, depth cap, ids and tombstone shape, so it is safe on a raw client tree. */
export type MenuTreeValidatorMode = "editor" | "publish" | "system" | "structure";

export interface MenuTreeValidatorInput {
    tree: NavigationMenuNode[];
    previousTree?: NavigationMenuNode[];
    mode: MenuTreeValidatorMode;
}

export interface IMenuTreeValidator {
    execute(input: MenuTreeValidatorInput): Promise<NavigationMenuValidationIssue[]>;
}

export const MenuTreeValidator = createAbstraction<IMenuTreeValidator>(
    "NavigationMenus/MenuTreeValidator"
);

export namespace MenuTreeValidator {
    export type Interface = IMenuTreeValidator;
    export type Input = MenuTreeValidatorInput;
}
