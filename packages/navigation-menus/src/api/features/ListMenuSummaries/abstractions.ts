import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuIdentity } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuStatus } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuSyncMode } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuBuildError } from "~/api/domain/NavigationMenuGroupOwner.js";
import type { MenuNodeIssueCounts } from "~/api/domain/NodeIssueCounts.js";
import type { TranslationFlagCounts } from "~/api/domain/TranslationFlags.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface MenuSummaryBuild {
    building: boolean;
    builtAt?: string;
    error?: NavigationMenuBuildError;
    failedLanguages: number;
    languages: number;
}

export interface MenuSummaryDuplicate {
    created: number;
    total: number;
    running: boolean;
}

export interface NavigationMenuSummary {
    menuId: string;
    title: string;
    language?: string;
    status: NavigationMenuStatus;
    version: number;
    savedOn: string;
    savedBy: NavigationMenuIdentity;
    modifiedBySync: boolean;
    groupId: string;
    slug: string;
    isRoot: boolean;
    rootMenuId: string | null;
    copyCount: number;
    syncMode?: NavigationMenuSyncMode;
    publishedRevisionId: string | null;
    changesPending: boolean;
    slugConflict: boolean;
    duplicating: boolean;
    duplicate?: MenuSummaryDuplicate;
    build: MenuSummaryBuild;
    issues: MenuNodeIssueCounts;
    translation?: TranslationFlagCounts;
    syncError?: NavigationMenuBuildError;
    needsAttention: boolean;
}

export interface ListMenuSummariesOutput {
    items: NavigationMenuSummary[];
    truncated: boolean;
}

type IListMenuSummariesError = NavigationMenuNotAuthorizedError | NavigationMenuPersistenceError;

export interface IListMenuSummariesUseCase {
    execute(): Promise<Result<ListMenuSummariesOutput, IListMenuSummariesError>>;
}

export const ListMenuSummariesUseCase = createAbstraction<IListMenuSummariesUseCase>(
    "NavigationMenus/ListMenuSummariesUseCase"
);

export namespace ListMenuSummariesUseCase {
    export type Interface = IListMenuSummariesUseCase;
    export type Output = ListMenuSummariesOutput;
    export type Error = IListMenuSummariesError;
}
