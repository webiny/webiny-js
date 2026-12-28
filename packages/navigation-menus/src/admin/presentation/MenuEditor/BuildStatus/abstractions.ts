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
    text: string;
    reason: string | null;
}

export interface BuildStatusVm {
    kind: BuildStatusKind;
    notBuiltReason: string | null;
    tag: TextWithTime | null;
    building: boolean;
    languages: BuildLanguageLine[];
    failedExplanation: string | null;
    detailsOpen: boolean;
    nodeIssues: Record<string, MenuNodeIssue[]>;
    targetTitles: Record<string, MenuTargetTitle>;
    canRebuild: boolean;
    canStop: boolean;
    rebuildDisabledReason: string | null;
}

export type LanguageLabel = (code: string | null) => string;

export interface BuildStatusStartInput {
    menuId: string;
    groupId: string;
    status: MenuBuildStatus;
    languageLabel: LanguageLabel;
    canEdit: boolean;
    hasPublished: boolean;
    latest: boolean;
}

export interface IBuildStatusPresenter {
    vm: BuildStatusVm;
    readonly endedBuilds: number;
    attach(host: EditorHost): void;
    start(input: BuildStatusStartInput): void;
    markBuilding(): void;
    setHasPublished(hasPublished: boolean): void;
    refresh(): Promise<void>;
    rebuild(): Promise<void>;
    stop(): Promise<void>;
    openDetails(): void;
    closeDetails(): void;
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
