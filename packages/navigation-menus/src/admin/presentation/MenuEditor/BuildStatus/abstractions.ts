import { createAbstraction } from "@webiny/feature/admin";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuNodeIssue } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuTargetTitle } from "~/admin/domain/MenuBuildStatus.js";
import type { TextWithTime } from "~/admin/domain/TextWithTime.js";
import type { EditorHost } from "~/admin/presentation/MenuEditor/EditorHost.js";

export type BuildStatusKind =
    | "building"
    | "identifierInUse"
    | "failed"
    | "stopped"
    | "live"
    | "notBuilt";

export type BuildLanguageState = "live" | "failed" | "notBuilt";

export interface BuildLanguageLine {
    menuId: string;
    label: string;
    state: BuildLanguageState;
    builtAt: string | null;
    errorMessage: string | null;
    /** The line's text; a live line's is followed by `builtAt`. */
    text: string;
    /** Why a not-built line is not built; null for other states and unknown members. */
    reason: string | null;
}

export interface BuildStatusVm {
    kind: BuildStatusKind;
    /** Why the open menu is not built; set only while `kind` is "notBuilt". */
    notBuiltReason: string | null;
    /** Null while building (the view shows the loader) and before `start`. */
    tag: TextWithTime | null;
    building: boolean;
    languages: BuildLanguageLine[];
    failedLabels: string[];
    /** What "Rebuild menu" does about the failed languages; null when none failed. */
    failedExplanation: string | null;
    liveCount: number;
    totalCount: number;
    detailsOpen: boolean;
    /** Empty in a revision view. */
    nodeIssues: Record<string, MenuNodeIssue[]>;
    /** By node id; set in a revision view too. */
    targetTitles: Record<string, MenuTargetTitle>;
    canRebuild: boolean;
    canStop: boolean;
    rebuildDisabledReason: string | null;
}

export type LanguageLabel = (code: string | null) => string;

export interface BuildStatusStartInput {
    menuId: string;
    /** The menu's group: a build message for it reads the status again. */
    groupId: string;
    /** The status the editor load read. */
    status: MenuBuildStatus;
    languageLabel: LanguageLabel;
    canEdit: boolean;
    /** The menu has a published revision: a build only builds that one, so none means no rebuild. */
    hasPublished: boolean;
    /** False in a revision view: no node issues. */
    latest: boolean;
}

export interface IBuildStatusPresenter {
    vm: BuildStatusVm;
    /**
     * Grows by one when a read finds a build finished: one shown as building, or one only the
     * build message told about (a sync from the copies drawer, a sync mode change).
     */
    readonly endedBuilds: number;
    attach(host: EditorHost): void;
    /**
     * Takes the load's status and listens for the group's build messages; while building, a
     * fallback read every 60 s.
     */
    start(input: BuildStatusStartInput): void;
    /** Shows the status as building at once, after a write that starts a build. */
    markBuilding(): void;
    /** Called by the editor presenter when a write or read changes the published revision. */
    setHasPublished(hasPublished: boolean): void;
    /** Reads the status again; an error keeps the last status. */
    refresh(): Promise<void>;
    /** Never rejects: an error goes to the host's notifier. A no-op without a published revision. */
    rebuild(): Promise<void>;
    /** Never rejects: an error goes to the host's notifier. */
    stop(): Promise<void>;
    openDetails(): void;
    closeDetails(): void;
    /** Stops listening and reading, clears the view model (called by the editor load). */
    reset(): void;
    /** Stops polling for good; a rebuild or stop still running reads nothing after it. */
    dispose(): void;
}

export const BuildStatusPresenter = createAbstraction<IBuildStatusPresenter>(
    "NavigationMenus/BuildStatusPresenter"
);

export namespace BuildStatusPresenter {
    export type Interface = IBuildStatusPresenter;
    export type ViewModel = BuildStatusVm;
}
