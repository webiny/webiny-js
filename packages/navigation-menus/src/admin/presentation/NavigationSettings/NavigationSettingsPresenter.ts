import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import { runInAction } from "mobx";
import type React from "react";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { LanguageDto } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { SettingInputProps } from "~/admin/config/SettingInputProps.js";
import { SettingsFieldRegistry } from "~/admin/config/SettingsFieldRegistry.js";
import type { SettingContextInput } from "~/admin/config/SettingContextInput.js";
import type { SettingsFieldConfig } from "~/admin/config/types.js";
import type { CodeChanges } from "~/admin/domain/settings/CodeChanges.js";
import type { NavigationSettingsState } from "~/admin/domain/settings/NavigationSettingsState.js";
import type { UpdateNavigationSettingsResult } from "~/admin/domain/settings/UpdateNavigationSettingsResult.js";
import { SettingsLevelChain } from "~/admin/domain/settings/SettingsLevelChain.js";
import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";
import { GetCodeChangesUseCase } from "~/admin/features/GetCodeChanges/abstractions.js";
import { LoadNavigationSettingsUseCase } from "~/admin/features/LoadNavigationSettings/abstractions.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { RebuildAllMenusUseCase } from "~/admin/features/RebuildAllMenus/abstractions.js";
import { SettingKeySegments } from "~/admin/features/SettingKeySegments/abstractions.js";
import { UpdateNavigationSettingsUseCase } from "~/admin/features/UpdateNavigationSettings/abstractions.js";
import { SegmentItemList } from "../Settings/SegmentItemList.js";
import type { SegmentFilter } from "../Settings/SegmentFilter.js";
import { SettingSegmentsLoader } from "../Settings/SettingSegmentsLoader.js";
import { SettingsLevelText } from "../Settings/SettingsLevelText.js";
import { SettingsSections } from "../Settings/SettingsSections.js";
import type { SettingsScope } from "../Settings/SettingsScope.js";
import type { SettingSegmentItemVm } from "../Settings/SettingsSectionVm.js";
import type { SettingsSectionVm } from "../Settings/SettingsSectionVm.js";
import { NavigationSettingsPresenter as Abstraction } from "./abstractions.js";
import type { INavigationSettingsPresenter } from "./abstractions.js";
import type { NavigationSettingsInit } from "./abstractions.js";
import type { NavigationSettingsVm } from "./abstractions.js";
import type { SettingsNotifier } from "./abstractions.js";
import type { SettingsScopeItemVm } from "./abstractions.js";
import type { CodeChangedVm } from "./CodeChangedVm.js";
import { CodeChangedText } from "../CodeChangedText.js";
import { SegmentItemsState } from "./SegmentItemsState.js";
import { SettingsDraft } from "./SettingsDraft.js";
import { SettingsSaveIssues } from "./SettingsSaveIssues.js";
import { SettingsSaveWarnings } from "./SettingsSaveWarnings.js";
import { SettingsScopeId } from "~/admin/domain/settings/SettingsScopeId.js";
import { EffectiveBaseUrl } from "~/admin/domain/settings/EffectiveBaseUrl.js";
import { EffectiveTrailingSlash } from "~/admin/domain/settings/EffectiveTrailingSlash.js";
import type { TrailingSlashMode } from "~/shared/TrailingSlashMode.js";

const SITE_WIDE_TEXT = "site-wide";
const SITE_WIDE_LABEL = "Site-wide";
const TITLE_PREFIX = "Navigation settings";
const SAVED_TEXT = "Settings saved. Menus rebuild in the background.";
const FIX_ERRORS_TEXT = "Fix the errors before saving.";
const REBUILD_STARTED_TEXT = "Rebuild started.";
const REBUILD_STARTED_REASON = "A rebuild was started.";
const REBUILD_STARTING_TEXT = "Starting the rebuild…";

type IssueMaps = Record<string, Record<string, string>>;
type WarningMaps = Record<string, Record<string, string[]>>;

class NavigationSettingsPresenterImpl implements INavigationSettingsPresenter {
    private notifier: SettingsNotifier | null = null;
    private disposed = false;
    private registry = SettingsFieldRegistry.from([]);
    private state: NavigationSettingsState | null = null;
    private draft: SettingsDraft | null = null;
    private readonly segments: SettingSegmentsLoader;
    private readonly segmentItems = SegmentItemsState.create();
    private languages: LanguageDto[] | null = null;
    private codeChanges: CodeChanges | null = null;
    private loading = true;
    private loadError: string | null = null;
    private selectedScopeId: string = SettingsScopeId.GLOBAL;
    private focusKey: string | null = null;
    private saving = false;
    private rebuildStarted = false;
    private rebuilding = false;
    private dialog: "stale" | null = null;
    private errors: IssueMaps = {};
    private generalErrors: string[] = [];
    private warnings: WarningMaps = {};

    constructor(
        private readonly loadSettings: LoadNavigationSettingsUseCase.Interface,
        private readonly updateSettings: UpdateNavigationSettingsUseCase.Interface,
        private readonly getCodeChanges: GetCodeChangesUseCase.Interface,
        private readonly rebuildAllMenus: RebuildAllMenusUseCase.Interface,
        private readonly permissions: NavigationMenuPermissions.Interface,
        segmentProviders: SettingKeySegments.Interface[],
        private readonly listLanguages: ListLanguagesUseCase.Interface | undefined
    ) {
        this.segments = new SettingSegmentsLoader(segmentProviders);
        makeAutoObservable<
            NavigationSettingsPresenterImpl,
            | "notifier"
            | "disposed"
            | "registry"
            | "state"
            | "draft"
            | "segments"
            | "segmentItems"
            | "languages"
            | "codeChanges"
            | "errors"
            | "generalErrors"
            | "warnings"
            | "loadSettings"
            | "updateSettings"
            | "getCodeChanges"
            | "rebuildAllMenus"
            | "permissions"
            | "listLanguages"
        >(this, {
            vm: true,
            notifier: false,
            disposed: false,
            registry: observableRef,
            state: observableRef,
            draft: observableRef,
            // Observable itself.
            segments: false,
            segmentItems: false,
            languages: observableRef,
            codeChanges: observableRef,
            errors: observableRef,
            warnings: observableRef,
            generalErrors: observableRef,
            loadSettings: false,
            updateSettings: false,
            getCodeChanges: false,
            rebuildAllMenus: false,
            permissions: false,
            listLanguages: false
        });
    }

    get vm(): NavigationSettingsVm {
        return {
            loading: this.loading,
            loadError: this.loadError,
            scopes: this.scopeItems(),
            selectedScopeId: this.selectedScopeId,
            title: `${TITLE_PREFIX} · ${this.scopeLabel(this.selectedScopeId)}`,
            sections: this.sections(),
            openSegmentItem: this.segmentItems.openKey,
            segmentFilter: this.segmentItems.filter,
            segmentSearch: this.segmentItems.search,
            focusKey: this.focusKey,
            baseUrlMissing: this.baseUrlMissing(),
            generalErrors: this.generalErrors,
            dirty: this.draft?.dirty ?? false,
            saving: this.saving,
            canEdit: this.canEdit(),
            codeChanges: this.codeChangedVm(),
            rebuildAllDisabledReason: this.rebuildDisabledReason(),
            dialog: this.dialog
        };
    }

    setNotifier(notifier: SettingsNotifier): void {
        this.notifier = notifier;
    }

    setRegistrations(configs: SettingsFieldConfig[]): void {
        this.registry = SettingsFieldRegistry.from(configs);
    }

    inputFor(key: string): React.ComponentType<SettingInputProps> {
        return this.registry.inputFor(key);
    }

    contextFor(key: string): Record<string, unknown> | null {
        return this.registry.contextFor(this.contextInput(key));
    }

    columnsFor(key: string): "half" | null {
        return this.registry.columnsFor(key);
    }

    levelLabel(level: SettingsLevelValues): string {
        const languageName = this.languageName(level.language ?? "");
        return SettingsLevelText.from(level.level, languageName).text;
    }

    async init(params: NavigationSettingsInit): Promise<void> {
        // An unknown scope falls back to site-wide once the scopes are listed.
        await this.fetch(params.scope ?? SettingsScopeId.GLOBAL);
    }

    async reloadAfterStale(): Promise<void> {
        const scopeId = this.selectedScopeId;
        this.dialog = null;
        await this.fetch(scopeId);
    }

    closeDialog(): void {
        this.dialog = null;
    }

    selectScope(id: string): void {
        if (id !== this.selectedScopeId && this.scopeItems().some(scope => scope.id === id)) {
            this.selectedScopeId = id;
            this.segmentItems.reset();
            // A key not focused yet must not take the focus in another scope later.
            this.focusKey = null;
        }
    }

    /** Selects site-wide, where the setting lives, and asks the view to focus its input. */
    focusSetting(key: string): void {
        this.selectScope(SettingsScopeId.GLOBAL);
        this.focusKey = key;
    }

    focusDone(): void {
        this.focusKey = null;
    }

    setValue(key: string, value: unknown): void {
        const draft = this.editableDraft();
        if (!draft) {
            return;
        }
        const scopeId = this.selectedScopeId;
        /*
         * Site-wide inherits nothing: an empty value is no value. A language keeps it, so the
         * server's message shows instead of a silent switch to the inherited value.
         */
        if (scopeId === SettingsScopeId.GLOBAL && value === "") {
            draft.remove(scopeId, key);
        } else {
            draft.set(scopeId, key, value);
        }
        this.clearRowNotes(scopeId, key);
    }

    setOwn(key: string): void {
        const draft = this.editableDraft();
        if (!draft || this.selectedScopeId === SettingsScopeId.GLOBAL) {
            return;
        }
        // The row reads the chain from the scope's own level down, so the copy does too.
        const own: SettingsLevelValues = {
            level: "language",
            language: SettingsScopeId.languageCode(this.selectedScopeId),
            values: draft.values(this.selectedScopeId)
        };
        const global = this.globalLevel(draft);
        const resolved = SettingsLevelChain.from([own, global]).resolve(this.cascadeKeys(key));
        const value = resolved ? resolved.value : this.registry.emptyValue(key);
        draft.set(this.selectedScopeId, key, value);
        this.clearRowNotes(this.selectedScopeId, key);
    }

    reset(key: string): void {
        const draft = this.editableDraft();
        if (!draft) {
            return;
        }
        draft.remove(this.selectedScopeId, key);
        this.clearRowNotes(this.selectedScopeId, key);
    }

    openSegmentItem(key: string): void {
        const item = this.findItem(key);
        const draft = this.draft;
        if (!item || !draft) {
            return;
        }
        const keys = item.rows.map(row => row.key);
        this.segmentItems.open(key, keys, draft.values(this.selectedScopeId));
    }

    doneSegmentItem(): void {
        this.segmentItems.done();
    }

    cancelSegmentItem(): void {
        const changed = this.segmentItems.cancel(this.editableDraft(), this.selectedScopeId);
        changed.forEach(key => this.clearRowNotes(this.selectedScopeId, key));
    }

    useDefaultsForSegmentItem(): void {
        const open = this.segmentItems.openKey;
        const item = open === null ? null : this.findItem(open);
        if (!item) {
            return;
        }
        const keys = item.rows.map(row => row.key);
        const draft = this.editableDraft();
        if (this.segmentItems.useDefaults(draft, this.selectedScopeId, keys)) {
            keys.forEach(key => this.clearRowNotes(this.selectedScopeId, key));
        }
    }

    setSegmentFilter(filter: SegmentFilter): void {
        this.segmentItems.setFilter(filter);
    }

    setSegmentSearch(search: string): void {
        this.segmentItems.setSearch(search);
    }

    async retrySegments(prefix: string): Promise<void> {
        await this.segments.retry(prefix);
    }

    cancel(): void {
        if (!this.canEdit() || !this.draft) {
            return;
        }
        this.draft.reset();
        this.segmentItems.reset();
        this.errors = {};
        this.generalErrors = [];
        this.warnings = {};
    }

    async save(): Promise<void> {
        const draft = this.editableDraft();
        if (!draft || !this.state || this.saving || !draft.dirty) {
            return;
        }
        this.saving = true;
        const result = await this.updateSettings.execute(draft.toInput(this.state.hash));
        if (this.disposed) {
            return;
        }
        runInAction(() => {
            this.saving = false;
            if (result.isOk()) {
                this.adoptSaved(draft, result.value);
                return;
            }
            this.showSaveError(result.error);
        });
    }

    async rebuildAll(): Promise<void> {
        if (!this.canEdit() || this.rebuildStarted || this.rebuilding) {
            return;
        }
        this.rebuilding = true;
        const result = await this.rebuildAllMenus.execute();
        if (this.disposed) {
            return;
        }
        runInAction(() => {
            this.rebuilding = false;
            if (result.isFail()) {
                this.notifier?.error(result.error.message);
                return;
            }
            this.rebuildStarted = true;
            this.notifier?.success(REBUILD_STARTED_TEXT);
        });
    }

    dispose(): void {
        this.disposed = true;
        this.segments.dispose();
    }

    private async fetch(scopeId: string): Promise<void> {
        this.loading = true;
        this.loadError = null;
        this.focusKey = null;
        const settings = this.loadSettings.execute();
        const languages = this.listLanguages ? this.listLanguages.execute() : null;
        // The providers need the loaded fields, so they list as soon as these arrive.
        const segments = settings.then(result => {
            if (result.isOk()) {
                return this.segments.listUsed(result.value.fields);
            }
            return [];
        });
        // Only those who can open the settings and rebuild the menus read the code changes.
        const codeChanges = this.canEdit() ? this.getCodeChanges.execute() : null;
        const [settingsResult, codeChangesResult, languagesResult, segmentLists] =
            await Promise.all([settings, codeChanges, languages, segments]);
        if (this.disposed) {
            return;
        }
        runInAction(() => {
            if (settingsResult.isFail()) {
                this.loadError = settingsResult.error.message;
                this.loading = false;
                return;
            }
            const state = settingsResult.value;
            this.state = state;
            this.draft = SettingsDraft.from(state.settings);
            this.segmentItems.reset();
            this.segments.adopt(segmentLists);
            this.codeChanges = codeChangesResult?.isOk() ? codeChangesResult.value : null;
            // A failed language read leaves the codes as labels.
            this.languages = languagesResult?.isOk() ? languagesResult.value : null;
            this.errors = {};
            this.generalErrors = [];
            this.warnings = {};
            this.loading = false;
            this.keepSelection(scopeId);
        });
    }

    private adoptSaved(draft: SettingsDraft, saved: UpdateNavigationSettingsResult): void {
        draft.adopt(saved.settings);
        this.segmentItems.reset();
        if (this.state) {
            this.state = { ...this.state, settings: saved.settings, hash: saved.hash };
        }
        this.warnings = SettingsSaveWarnings.from(saved.warnings).byScope;
        this.errors = {};
        this.generalErrors = [];
        // A stored-only language emptied by this save is no scope any more.
        this.keepSelection(this.selectedScopeId);
        this.notifier?.success(SAVED_TEXT);
    }

    /** Keeps the scope selected while it is listed, else selects site-wide. */
    private keepSelection(scopeId: string): void {
        const listed = this.scopeItems().some(scope => scope.id === scopeId);
        this.selectedScopeId = listed ? scopeId : SettingsScopeId.GLOBAL;
    }

    private showSaveError(error: UpdateNavigationSettingsUseCase.Error): void {
        if (error.is("NavigationMenus/Settings/Stale")) {
            this.dialog = "stale";
            return;
        }
        if (error.is("NavigationMenus/Menu/ValidationError")) {
            const issues = error.data?.issues;
            const mapped = SettingsSaveIssues.from(Array.isArray(issues) ? issues : []);
            this.errors = mapped.errors;
            this.generalErrors = mapped.general;
            this.warnings = {};
            const keepOpen = this.openItemHasError();
            this.selectFirstScopeWithErrors();
            if (!keepOpen) {
                this.segmentItems.reset();
                this.openFirstItemWithError();
            }
            this.notifier?.error(FIX_ERRORS_TEXT);
            return;
        }
        this.notifier?.error(error.message);
    }

    private selectFirstScopeWithErrors(): void {
        const items = this.scopeItems();
        if (items.find(scope => scope.id === this.selectedScopeId)?.errorCount) {
            return;
        }
        const first = items.find(scope => scope.errorCount > 0);
        if (first) {
            this.selectedScopeId = first.id;
        }
    }

    private openItemHasError(): boolean {
        const open = this.segmentItems.openKey;
        return open !== null && this.findItem(open)?.summary.hasError === true;
    }

    private openFirstItemWithError(): void {
        const draft = this.draft;
        const first = this.items().find(item => item.summary.hasError);
        if (first && draft) {
            const keys = first.rows.map(row => row.key);
            this.segmentItems.open(first.key, keys, draft.values(this.selectedScopeId));
        }
    }

    /** Every item of the selected scope, unfiltered: Defaults, then the segment items by label. */
    private items(): SettingSegmentItemVm[] {
        return this.allSections().flatMap(section => {
            const sorted = SegmentItemList.from(section, "all", "", null).toList();
            const defaults = sorted.defaults ? [sorted.defaults] : [];
            const segmented = sorted.segmentGroups.flatMap(group => group.items);
            return [...defaults, ...segmented];
        });
    }

    private findItem(key: string): SettingSegmentItemVm | undefined {
        return this.items().find(item => item.key === key);
    }

    private codeChangedVm(): CodeChangedVm | null {
        if (!this.codeChanges || this.codeChanges.outdatedMenus <= 0) {
            return null;
        }
        const text = CodeChangedText.from(this.codeChanges);
        const actionText = this.rebuilding ? REBUILD_STARTING_TEXT : text.action();
        return {
            title: text.title(),
            lines: text.lines(),
            note: text.note(),
            actionText,
            pending: this.rebuilding
        };
    }

    private rebuildDisabledReason(): string | null {
        return this.rebuildStarted ? REBUILD_STARTED_REASON : null;
    }

    private canEdit(): boolean {
        return this.permissions.canEdit("settings");
    }

    private editableDraft(): SettingsDraft | null {
        return this.canEdit() ? this.draft : null;
    }

    private clearRowNotes(scopeId: string, key: string): void {
        const warnings = this.warnings[scopeId];
        if (warnings && Object.hasOwn(warnings, key)) {
            const next = { ...warnings };
            delete next[key];
            this.warnings = { ...this.warnings, [scopeId]: next };
        }
        const errors = this.errors[scopeId];
        if (errors && Object.hasOwn(errors, key)) {
            const next = { ...errors };
            delete next[key];
            this.errors = { ...this.errors, [scopeId]: next };
        }
    }

    private globalLevel(draft: SettingsDraft): SettingsLevelValues {
        return {
            level: "global",
            language: null,
            values: draft.values(SettingsScopeId.GLOBAL)
        };
    }

    private languageName(code: string): string {
        return this.languages?.find(language => language.code === code)?.name ?? code;
    }

    private scopeLabel(id: string): string {
        const code = SettingsScopeId.languageCode(id);
        return code === null ? SITE_WIDE_LABEL : this.languageName(code);
    }

    private scopeItems(): SettingsScopeItemVm[] {
        const draft = this.draft;
        if (!draft) {
            return [];
        }
        const listed = (this.languages ?? []).map(language => language.code);
        const stored = draft.languageCodes.filter(code => !listed.includes(code));
        const ids = [
            SettingsScopeId.GLOBAL,
            ...[...listed, ...stored].map(code => SettingsScopeId.language(code))
        ];
        return ids.map(id => ({
            id,
            label: this.scopeLabel(id),
            setCount: Object.keys(draft.values(id)).length,
            errorCount: Object.keys(this.errors[id] ?? {}).length,
            isSiteWide: id === SettingsScopeId.GLOBAL
        }));
    }

    private selectedScope(): SettingsScope {
        const code = SettingsScopeId.languageCode(this.selectedScopeId);
        if (code === null) {
            return { level: "global", language: null, label: SITE_WIDE_TEXT };
        }
        return { level: "language", language: code, label: this.languageName(code) };
    }

    private contextInput(key: string): SettingContextInput {
        const scope = this.selectedScope();
        return { settingKey: key, level: scope.level, language: scope.language, node: null };
    }

    private cascadeKeys(key: string): string[] {
        return this.registry.cascadeKeys(this.contextInput(key));
    }

    private sections(): SettingsSectionVm[] {
        const { filter, search, openKey } = this.segmentItems;
        return this.allSections().map(section =>
            SegmentItemList.from(section, filter, search, openKey).toList()
        );
    }

    private allSections(): SettingsSectionVm[] {
        const { draft, state } = this;
        if (!draft || !state) {
            return [];
        }
        const scope = this.selectedScope();
        const inherited = scope.level === "language" ? [this.globalLevel(draft)] : [];
        return SettingsSections.from({
            scope,
            fields: state.fields,
            segments: this.segments.segments,
            values: draft.values(this.selectedScopeId),
            inherited,
            cascadeKeys: key => this.cascadeKeys(key),
            valueLabels: key => this.registry.valueLabelsFor(key),
            baseUrl: this.baseUrl(draft),
            trailingSlash: this.trailingSlash(draft),
            changedItemKey: this.changedItemKey(draft),
            levelLabel: level => this.levelLabel(level),
            errors: this.errors[this.selectedScopeId] ?? {},
            warnings: this.warnings[this.selectedScopeId] ?? {},
            readOnly: !this.canEdit()
        }).toList();
    }

    /** The site-wide draft value, overridden by the selected language's own value when set. */
    private baseUrl(draft: SettingsDraft): string | null {
        const globalValues = draft.values(SettingsScopeId.GLOBAL);
        const values = [globalValues[EffectiveBaseUrl.KEY]];
        if (this.selectedScopeId !== SettingsScopeId.GLOBAL) {
            const scopeValues = draft.values(this.selectedScopeId);
            values.unshift(scopeValues[EffectiveBaseUrl.KEY]);
        }
        return EffectiveBaseUrl.from(values).value();
    }

    private trailingSlash(draft: SettingsDraft): TrailingSlashMode | null {
        const globalValues = draft.values(SettingsScopeId.GLOBAL);
        const values = [globalValues[EffectiveTrailingSlash.KEY]];
        if (this.selectedScopeId !== SettingsScopeId.GLOBAL) {
            const scopeValues = draft.values(this.selectedScopeId);
            values.unshift(scopeValues[EffectiveTrailingSlash.KEY]);
        }
        return EffectiveTrailingSlash.from(values).value();
    }

    private changedItemKey(draft: SettingsDraft): string | null {
        const changed = this.segmentItems.isChanged(draft, this.selectedScopeId);
        return changed ? this.segmentItems.openKey : null;
    }

    private baseUrlMissing(): boolean {
        if (!this.draft) {
            return false;
        }
        const value = this.draft.values(SettingsScopeId.GLOBAL).baseUrl;
        return value === undefined || value === null || value === "";
    }
}

export const NavigationSettingsPresenter = Abstraction.createImplementation({
    implementation: NavigationSettingsPresenterImpl,
    dependencies: [
        LoadNavigationSettingsUseCase,
        UpdateNavigationSettingsUseCase,
        GetCodeChangesUseCase,
        RebuildAllMenusUseCase,
        NavigationMenuPermissions,
        [SettingKeySegments, { multiple: true }],
        [ListLanguagesUseCase, { optional: true }]
    ]
});
