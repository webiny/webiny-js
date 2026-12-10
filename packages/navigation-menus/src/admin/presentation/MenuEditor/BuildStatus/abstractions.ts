import { createAbstraction } from "@webiny/feature/admin";
import type { MenuBuildStatus, MenuNodeIssue } from "~/admin/domain/MenuBuildStatus.js";
import type { TextWithTime } from "~/admin/domain/TextWithTime.js";
import type { EditorHost } from "../EditorHost.js";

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
    /** Called by the editor presenter's constructor (Decision 22). */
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
