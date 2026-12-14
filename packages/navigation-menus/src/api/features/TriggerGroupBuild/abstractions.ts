import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface TriggerGroupBuildInput {
    groupKeys: string[];
    /** Only with one group key. */
    touchedMenuIds?: string[];
    /** Only with one group key: menu id to ISO deletion time. */
    deletedMenuIds?: Record<string, string>;
    /** Only with one group key. */
    syncRequestedMenuIds?: string[];
    /** Only with one group key. */
    syncSuggestedMenuIds?: string[];
}

export interface ITriggerGroupBuild {
    execute(input: TriggerGroupBuildInput): Promise<Result<void, NavigationMenuPersistenceError>>;
}

export const TriggerGroupBuild = createAbstraction<ITriggerGroupBuild>(
    "NavigationMenus/TriggerGroupBuild"
);

export namespace TriggerGroupBuild {
    export type Interface = ITriggerGroupBuild;
    export type Input = TriggerGroupBuildInput;
}
