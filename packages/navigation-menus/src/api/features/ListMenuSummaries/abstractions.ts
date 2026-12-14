import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuIdentity } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuStatus } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuSyncMode } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuBuildError } from "~/api/domain/NavigationMenuGroupOwner.js";
import type { MenuNodeIssueCounts } from "~/api/domain/countNodeIssues.js";
import type { TranslationFlagCounts } from "~/api/domain/translationFlags.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface MenuSummaryBuild {
    /** The group owner's heartbeat is fresh. */
    building: boolean;
    /** This menu's own build. */
    builtAt?: string;
    /** The owner's build error of this menu. */
    error?: NavigationMenuBuildError;
    /** Listed group members with a build error. */
    failedLanguages: number;
    /** Listed group members. */
    languages: number;
}

export interface MenuSummaryDuplicate {
    /** Listed menus of the duplicating group. */
    created: number;
    /** Listed menus of the group it duplicates, never below `created`. */
    total: number;
    /** The duplicate task is pending or running; false means the duplicate stopped. */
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
    /** The latest revision was written by the system (sync). */
    modifiedBySync: boolean;
    groupId: string;
    slug: string;
    isRoot: boolean;
    rootMenuId: string | null;
    /** Listed copies of a root; 0 for a copy. */
    copyCount: number;
    syncMode?: NavigationMenuSyncMode;
    publishedRevisionId: string | null;
    changesPending: boolean;
    slugConflict: boolean;
    duplicating: boolean;
    duplicate?: MenuSummaryDuplicate;
    build: MenuSummaryBuild;
    issues: MenuNodeIssueCounts;
    /** Copies only. */
    translation?: TranslationFlagCounts;
    syncError?: NavigationMenuBuildError;
    needsAttention: boolean;
}

export interface ListMenuSummariesOutput {
    items: NavigationMenuSummary[];
    /** More menus exist than `MAX_MENU_SUMMARIES`. */
    truncated: boolean;
}

type IListMenuSummariesError = NavigationMenuNotAuthorizedError | NavigationMenuPersistenceError;

export interface IListMenuSummariesUseCase {
    /** Every menu of the tenant, up to `MAX_MENU_SUMMARIES`, in seven batched storage reads. */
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
