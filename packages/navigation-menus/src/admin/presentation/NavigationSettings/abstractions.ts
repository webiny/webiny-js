import type React from "react";
import { createAbstraction } from "@webiny/feature/admin";
import type { SettingInputProps } from "~/admin/config/SettingInputProps.js";
import type { SettingsFieldConfig } from "~/admin/config/types.js";
import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";
import type { SegmentFilter } from "~/admin/presentation/Settings/SegmentFilter.js";
import type { SettingsSectionVm } from "~/admin/presentation/Settings/SettingsSectionVm.js";
import type { CodeChangedVm } from "./CodeChangedVm.js";

export interface SettingsScopeItemVm {
    id: string;
    label: string;
    setCount: number;
    errorCount: number;
    isSiteWide: boolean;
}

export interface NavigationSettingsVm {
    loading: boolean;
    loadError: string | null;
    scopes: SettingsScopeItemVm[];
    selectedScopeId: string;
    title: string;
    sections: SettingsSectionVm[];
    openSegmentItem: string | null;
    segmentFilter: SegmentFilter;
    segmentSearch: string;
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
    scope: string | null;
}

export interface SettingsNotifier {
    success(message: string): void;
    error(message: string): void;
}

export interface INavigationSettingsPresenter {
    readonly vm: NavigationSettingsVm;
    setNotifier(notifier: SettingsNotifier): void;
    init(params: NavigationSettingsInit): Promise<void>;
    setRegistrations(configs: SettingsFieldConfig[]): void;
    inputFor(key: string): React.ComponentType<SettingInputProps>;
    contextFor(key: string): Record<string, unknown> | null;
    columnsFor(key: string): "half" | null;
    levelLabel(level: SettingsLevelValues): string;
    selectScope(id: string): void;
    focusSetting(key: string): void;
    focusDone(): void;
    setValue(key: string, value: unknown): void;
    setOwn(key: string): void;
    reset(key: string): void;
    openSegmentItem(key: string): void;
    doneSegmentItem(): void;
    cancelSegmentItem(): void;
    useDefaultsForSegmentItem(): void;
    setSegmentFilter(filter: SegmentFilter): void;
    setSegmentSearch(search: string): void;
    retrySegments(prefix: string): Promise<void>;
    cancel(): void;
    save(): Promise<void>;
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
