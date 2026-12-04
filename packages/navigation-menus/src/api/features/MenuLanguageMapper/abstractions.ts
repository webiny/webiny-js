import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";
import type { MappedNodeData } from "~/api/domain/MappedNodeData.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface IMenuLanguageMapper {
    /** `nodes` is a flat list; children are not walked. */
    execute(
        nodes: NavigationMenuNode[],
        language: string
    ): Promise<Result<MappedNodeData, NavigationMenuPersistenceError>>;
}

export const MenuLanguageMapper = createAbstraction<IMenuLanguageMapper>(
    "NavigationMenus/MenuLanguageMapper"
);

export namespace MenuLanguageMapper {
    export type Interface = IMenuLanguageMapper;
}
