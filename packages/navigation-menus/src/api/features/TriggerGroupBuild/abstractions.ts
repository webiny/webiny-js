import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface TriggerGroupBuildInput {
    groupKeys: string[];
    // This and the fields below: only with one group key.
    touchedMenuIds?: string[];
    deletedMenuIds?: Record<string, string>;
    syncRequestedMenuIds?: string[];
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
