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

/** `editable` until the first build; `locked` after it; `copy` on a language copy. */
export type IdentifierFieldMode = "editable" | "locked" | "copy";

export interface IdentifierFieldVm {
    value: string;
    mode: IdentifierFieldMode;
    state: IdentifierState;
    feedback: IdentifierFeedbackVm;
    /** Not editable: a locked or copy identifier, or a read-only editor. */
    readOnly: boolean;
    /** A `changeMenuSlug` write is running. */
    changing: boolean;
    /** The last change's failure, other than `SlugTaken` and `SlugLocked`. */
    error: string | null;
    /** The danger alert: the error, else the failed identifier check's message. */
    alert: string | null;
    /** "Change identifier" is enabled: the value is `available`. */
    canChange: boolean;
    /** Why the locked identifier's "Duplicate as new menu" is disabled; null when enabled. */
    duplicateDisabledReason: string | null;
}

export interface MenuSettingsVm {
    open: boolean;
    tab: MenuSettingsTab;
    /** The draft title. */
    title: string;
    titleError: string | null;
    identifier: IdentifierFieldVm;
    contextLoading: boolean;
    contextError: string | null;
    contextReady: boolean;
    /** Nothing resolves for `baseUrl` from this menu down. */
    baseUrlMissing: boolean;
    sections: SettingsSectionVm[];
    /** The downstream overrides line by row key; rows without node overrides are not listed. */
    downstream: Record<string, string>;
    readOnly: boolean;
    /** The title and the menu settings with a save issue: the toolbar shows "<n> errors". */
    errorCount: number;
    /** The toolbar Tag text for `errorCount`: "1 error", "2 errors". */
    errorCountText: string;
}

/**
 * The menu settings drawer and the menu settings context the node form reads. It
 * writes the draft only through the host's `setTitle`, `setMenuSetting` and `removeMenuSetting`;
 * the identifier goes to `changeMenuSlug` at once, outside the editor's Save.
 */
export interface IMenuSettingsPresenter {
    readonly vm: MenuSettingsVm;
    /** The context load's error; the node form reads it without the whole `vm`. */
    readonly contextError: string | null;
    /** The context has loaded; the node form reads it without the whole `vm`. */
    readonly contextReady: boolean;
    attach(host: EditorHost): void;
    setRegistrations(configs: SettingsFieldConfig[]): void;
    setTitle(title: string): void;
    /** Refused in read-only, on a locked or copy identifier and while a change runs. */
    setIdentifier(value: string): void;
    /** Writes the identifier at once, outside the editor's Save; only when it is available. */
    changeIdentifier(): Promise<void>;
    /** The locked identifier's "Duplicate as new menu"; refused with a disabled reason. */
    openDuplicate(): void;
    /** Opens the drawer and starts the context load. */
    open(): void;
    close(): void;
    setTab(tab: MenuSettingsTab): void;
    /** One `LoadMenuSettings` per editor visit; a later call reuses it. */
    ensureContext(): void;
    /** Loads the context again after a failure. */
    retry(): void;
    /** Lists the segments of that provider again. */
    retrySegments(prefix: string): void;
    /** "Override for this menu": the inherited value, else the registration's empty value. */
    setOwn(key: string): void;
    /** "Reset": the menu inherits the key again. */
    reset(key: string): void;
    setValue(key: string, value: unknown): void;
    inputFor(key: string): React.ComponentType<SettingInputProps>;
    contextFor(key: string): Record<string, unknown> | null;
    /** The text of a level in the "Why this value?" list and the source tags. */
    levelLabel(level: SettingsLevelValues): string;
    /** What the node inherits for the setting: menu (working draft), language, site-wide. */
    inheritedFor(node: EditorNode, settingKey: string): ResolvedSetting | null;
    chainFor(node: EditorNode, settingKey: string): SettingChainEntry[];
    /** The API field of the key (a wildcard field for a concrete key); null before the load. */
    fieldFor(settingKey: string): SettingsFieldInfo | null;
    /**
     * The label of a node override row in parts: the wildcard field of the node's first cascade
     * key and its segment label ("Entry URL", "Article"); without the segment, `segment` is null
     * and `field` is the field's own label.
     */
    overrideLabelParts(node: EditorNode, settingKey: string): OverrideLabelParts;
    nodeInputFor(settingKey: string): React.ComponentType<SettingInputProps>;
    nodeContextFor(node: EditorNode, settingKey: string): Record<string, unknown> | null;
    nodeEmptyValue(settingKey: string): unknown;
    /** The registration's value to label map of the key; null without one. */
    valueLabelsFor(settingKey: string): Record<string, string> | null;
    /**
     * The effective base URL for a URL preview: the node's cascade, or the menu's without a node
     * (working draft, language, site-wide); null when none is set.
     */
    baseUrlFor(node: EditorNode | null): string | null;
    /** The effective trailing-slash mode for a URL preview, along the same cascade as `baseUrlFor`. */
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
