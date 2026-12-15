import type React from "react";
import { createAbstraction } from "@webiny/feature/admin";
import type { SettingInputProps } from "~/admin/config/SettingInputProps.js";
import type { SettingsFieldConfig } from "~/admin/config/types.js";
import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";
import type { SegmentFilter } from "~/admin/presentation/Settings/SegmentFilter.js";
import type { SettingsSectionVm } from "~/admin/presentation/Settings/SettingsSectionVm.js";
import type { CodeChangedVm } from "./CodeChangedVm.js";

/** One entry of the scope list: site-wide or a language. */
export interface SettingsScopeItemVm {
    /** "global" or "language:<code>". */
    id: string;
    label: string;
    setCount: number;
    errorCount: number;
    /** The site-wide scope, not a language. */
    isSiteWide: boolean;
}

export interface NavigationSettingsVm {
    loading: boolean;
    loadError: string | null;
    scopes: SettingsScopeItemVm[];
    selectedScopeId: string;
    title: string;
    sections: SettingsSectionVm[];
    /** The key of the one open segment item, else null. */
    openSegmentItem: string | null;
    segmentFilter: SegmentFilter;
    segmentSearch: string;
    /** The key of the setting the view focuses next, else null. */
    focusKey: string | null;
    baseUrlMissing: boolean;
    generalErrors: string[];
    dirty: boolean;
    saving: boolean;
    canEdit: boolean;
    codeChanges: CodeChangedVm | null;
    rebuildAllDisabledReason: string | null;
    dialog: "stale" | null;
}

export interface NavigationSettingsInit {
    /** The scope to select after the load, from the route; site-wide when unknown or null. */
    scope: string | null;
}

/** What the screen tells the user; the view supplies it once through `setNotifier`. */
export interface SettingsNotifier {
    success(message: string): void;
    error(message: string): void;
}

export interface INavigationSettingsPresenter {
    readonly vm: NavigationSettingsVm;
    setNotifier(notifier: SettingsNotifier): void;
    /** Loads the screen and selects `scope` when it is a listed scope. */
    init(params: NavigationSettingsInit): Promise<void>;
    setRegistrations(configs: SettingsFieldConfig[]): void;
    inputFor(key: string): React.ComponentType<SettingInputProps>;
    contextFor(key: string): Record<string, unknown> | null;
    /** `half` when the key's registration sits side by side with the next `half` field. */
    columnsFor(key: string): "half" | null;
    /** The text of a level in the "Why this value?" list and the source tags. */
    levelLabel(level: SettingsLevelValues): string;
    selectScope(id: string): void;
    /** Selects site-wide and sets `vm.focusKey`, for the view to focus that setting's input. */
    focusSetting(key: string): void;
    /** The view focused the input: clears `vm.focusKey`. */
    focusDone(): void;
    setValue(key: string, value: unknown): void;
    setOwn(key: string): void;
    reset(key: string): void;
    /** Opens the segment item and closes the open one; its own key again closes it (Done). */
    openSegmentItem(key: string): void;
    /** Closes the open segment item and keeps its edits. */
    doneSegmentItem(): void;
    /** Restores the open segment item's keys and closes it. */
    cancelSegmentItem(): void;
    /** Removes the scope's values of the open segment item's keys and closes it. */
    useDefaultsForSegmentItem(): void;
    setSegmentFilter(filter: SegmentFilter): void;
    setSegmentSearch(search: string): void;
    /** Lists the segments of that provider again. */
    retrySegments(prefix: string): Promise<void>;
    cancel(): void;
    save(): Promise<void>;
    /** Drops the edits, loads the screen again and closes the stale dialog. */
    reloadAfterStale(): Promise<void>;
    closeDialog(): void;
    rebuildAll(): Promise<void>;
    dispose(): void;
}

export const NavigationSettingsPresenter = createAbstraction<INavigationSettingsPresenter>(
    "NavigationMenus/NavigationSettingsPresenter"
);

export namespace NavigationSettingsPresenter {
    export type Interface = INavigationSettingsPresenter;
    export type ViewModel = NavigationSettingsVm;
}
