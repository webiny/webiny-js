import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface CreateMenuRepositoryInput {
    /** Must match the CMS entry id pattern; generated when absent. */
    id?: string;
    title: string;
    language?: string;
    tree: NavigationMenuNode[];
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
