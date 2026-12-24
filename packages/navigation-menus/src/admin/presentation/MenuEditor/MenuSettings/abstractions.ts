import type React from "react";
import { createAbstraction } from "@webiny/feature/admin";
import type { SettingInputProps } from "~/admin/config/SettingInputProps.js";
import type { SettingsFieldConfig } from "~/admin/config/types.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { ResolvedSetting } from "~/admin/domain/settings/ResolvedSetting.js";
import type { SettingChainEntry } from "~/admin/domain/settings/SettingChainEntry.js";
import type { SettingsFieldInfo } from "~/admin/domain/settings/SettingsFieldInfo.js";
import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";
import type { TrailingSlashMode } from "~/shared/TrailingSlashMode.js";
import type { IdentifierFeedbackVm } from "~/admin/presentation/IdentifierCheck/IdentifierFeedback.js";
import type { IdentifierState } from "~/admin/presentation/IdentifierCheck/IdentifierState.js";
import type { SettingsSectionVm } from "~/admin/presentation/Settings/SettingsSectionVm.js";
import type { EditorHost } from "~/admin/presentation/MenuEditor/EditorHost.js";
import type { OverrideLabelParts } from "./OverrideLabelParts.js";

export type MenuSettingsTab = "general" | "urls";

export type IdentifierFieldMode = "editable" | "locked" | "copy";

export interface IdentifierFieldVm {
    value: string;
    mode: IdentifierFieldMode;
    state: IdentifierState;
    feedback: IdentifierFeedbackVm;
    readOnly: boolean;
    changing: boolean;
    error: string | null;
    alert: string | null;
    canChange: boolean;
    duplicateDisabledReason: string | null;
}

export interface MenuSettingsVm {
    open: boolean;
    tab: MenuSettingsTab;
    title: string;
    titleError: string | null;
    identifier: IdentifierFieldVm;
    contextLoading: boolean;
    contextError: string | null;
    contextReady: boolean;
    baseUrlMissing: boolean;
    sections: SettingsSectionVm[];
    downstream: Record<string, string>;
    readOnly: boolean;
    errorCount: number;
    errorCountText: string;
}

export interface IMenuSettingsPresenter {
    readonly vm: MenuSettingsVm;
    // The node form reads these two without the whole `vm`.
    readonly contextError: string | null;
    readonly contextReady: boolean;
    attach(host: EditorHost): void;
    setRegistrations(configs: SettingsFieldConfig[]): void;
    setTitle(title: string): void;
    setIdentifier(value: string): void;
    changeIdentifier(): Promise<void>;
    openDuplicate(): void;
    open(): void;
    close(): void;
    setTab(tab: MenuSettingsTab): void;
    ensureContext(): void;
    retry(): void;
    retrySegments(prefix: string): void;
    setOwn(key: string): void;
    reset(key: string): void;
    setValue(key: string, value: unknown): void;
    inputFor(key: string): React.ComponentType<SettingInputProps>;
    contextFor(key: string): Record<string, unknown> | null;
    levelLabel(level: SettingsLevelValues): string;
    inheritedFor(node: EditorNode, settingKey: string): ResolvedSetting | null;
    chainFor(node: EditorNode, settingKey: string): SettingChainEntry[];
    fieldFor(settingKey: string): SettingsFieldInfo | null;
    overrideLabelParts(node: EditorNode, settingKey: string): OverrideLabelParts;
    nodeInputFor(settingKey: string): React.ComponentType<SettingInputProps>;
    nodeContextFor(node: EditorNode, settingKey: string): Record<string, unknown> | null;
    nodeEmptyValue(settingKey: string): unknown;
    valueLabelsFor(settingKey: string): Record<string, string> | null;
    baseUrlFor(node: EditorNode | null): string | null;
    trailingSlashFor(node: EditorNode | null): TrailingSlashMode | null;
    dispose(): void;
}

export const MenuSettingsPresenter = createAbstraction<IMenuSettingsPresenter>(
    "NavigationMenus/MenuSettingsPresenter"
);

export namespace MenuSettingsPresenter {
    export type Interface = IMenuSettingsPresenter;
    export type ViewModel = MenuSettingsVm;
    export type IdentifierViewModel = IdentifierFieldVm;
}
