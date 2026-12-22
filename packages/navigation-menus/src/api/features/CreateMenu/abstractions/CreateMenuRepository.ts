import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { StoredNavigationMenuNode } from "~/api/domain/StoredNavigationMenu.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface CreateMenuRepositoryInput {
    /** Must match the CMS entry id pattern; generated when absent. */
    id?: string;
    title: string;
    language?: string;
    nodes: StoredNavigationMenuNode[];
    settings?: Record<string, unknown>;
}

export interface ICreateMenuRepository {
    execute(
        input: CreateMenuRepositoryInput
    ): Promise<Result<NavigationMenu, NavigationMenuPersistenceError>>;
}

export const CreateMenuRepository = createAbstraction<ICreateMenuRepository>(
    "NavigationMenus/CreateMenuRepository"
);

export namespace CreateMenuRepository {
    export type Interface = ICreateMenuRepository;
    export type Input = CreateMenuRepositoryInput;
}
