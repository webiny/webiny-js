import { createAbstraction } from "@webiny/feature/admin";
import type { MenuBuildStatus, MenuNodeIssue } from "~/admin/domain/MenuBuildStatus.js";
import type { TextWithTime } from "~/admin/domain/TextWithTime.js";

export type BuildStatusKind =
    | "building"
    | "identifierInUse"
    | "failed"
    | "stopped"
    | "live"
    | "notBuilt";

export type BuildLanguageState = "live" | "failed" | "notBuilt";

/** One line of the build details dialog (Decision 14). */
export interface BuildLanguageLine {
    menuId: string;
    label: string;
    state: BuildLanguageState;
    builtAt: string | null;
    errorMessage: string | null;
}

export interface BuildStatusVm {
    kind: BuildStatusKind;
    /** Null while building (the view shows the loader) and before `start`. */
    tag: TextWithTime | null;
    building: boolean;
    languages: BuildLanguageLine[];
    failedLabels: string[];
    liveCount: number;
    totalCount: number;
    detailsOpen: boolean;
    /** Empty in a revision view (Decision 16). */
    nodeIssues: Record<string, MenuNodeIssue[]>;
    canRebuild: boolean;
    canStop: boolean;
    rebuildDisabledReason: string | null;
}

export type LanguageLabel = (code: string | null) => string;

export interface BuildStatusStartInput {
    menuId: string;
    /** The status the editor load read. */
    status: MenuBuildStatus;
    languageLabel: LanguageLabel;
    canEdit: boolean;
    /** False in a revision view: no node issues. */
    latest: boolean;
}

export interface IBuildStatusPresenter {
    vm: BuildStatusVm;
    /** Takes the load's status and polls every 5 s while building. */
    start(input: BuildStatusStartInput): void;
    /** Reads the status again; an error keeps the last status. */
    refresh(): Promise<void>;
    rebuild(): Promise<void>;
    stop(): Promise<void>;
    openDetails(): void;
    closeDetails(): void;
    /** Stops polling and clears the view model (called by the editor load). */
    reset(): void;
    dispose(): void;
}

export const BuildStatusPresenter = createAbstraction<IBuildStatusPresenter>(
    "NavigationMenus/BuildStatusPresenter"
);

export namespace BuildStatusPresenter {
    export type Interface = IBuildStatusPresenter;
    export type ViewModel = BuildStatusVm;
}
