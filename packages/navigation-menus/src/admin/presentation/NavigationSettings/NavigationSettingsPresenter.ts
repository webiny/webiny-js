import { makeAutoObservable, observableRef, runInAction } from "mobx";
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
import { SettingsSections } from "../Settings/SettingsSections.js";
import type { SettingSegmentList } from "../Settings/SettingsSectionsInput.js";
import type { SettingsScope } from "../Settings/SettingsScope.js";
import type { SettingsSectionVm } from "../Settings/SettingsSectionVm.js";
import { NavigationSettingsPresenter as Abstraction } from "./abstractions.js";
import type {
    INavigationSettingsPresenter,
    NavigationSettingsVm,
    SettingsNotifier,
    SettingsScopeItemVm
} from "./abstractions.js";
import type { CodeChangedVm } from "./CodeChangedVm.js";
import { CodeChangedText } from "./CodeChangedText.js";
import { SettingsDraft } from "./SettingsDraft.js";
import { SettingsSaveIssues } from "./SettingsSaveIssues.js";
import { SettingsSaveWarnings } from "./SettingsSaveWarnings.js";
import { SettingsScopeId } from "./SettingsScopeId.js";

const WILDCARD = ".*";
const SITE_WIDE_TEXT = "site-wide";
const SITE_WIDE_LABEL = "Site-wide";
const TITLE_PREFIX = "Navigation settings";
// Placeholders (plan 7d Decision 10).
const SAVED_TEXT = "Settings saved. Menus rebuild in the background.";
const FIX_ERRORS_TEXT = "Fix the errors before saving.";
const REBUILD_STARTED_TEXT = "Rebuild started.";
const REBUILD_STARTED_REASON = "A rebuild was started.";

type IssueMaps = Record<string, Record<string, string>>;
type WarningMaps = Record<string, Record<string, string[]>>;

class NavigationSettingsPresenterImpl implements INavigationSettingsPresenter {
    private notifier: SettingsNotifier | null = null;
    private disposed = false;
    private registry = SettingsFieldRegistry.from([]);
    private state: NavigationSettingsState | null = null;
    private draft: SettingsDraft | null = null;
    private segments: SettingSegmentList[] = [];
    private languages: LanguageDto[] | null = null;
    private codeChanges: CodeChanges | null = null;
    private loading = true;
    private loadError: string | null = null;
    private selectedScopeId: string = SettingsScopeId.GLOBAL;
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
        private readonly segmentProviders: SettingKeySegments.Interface[],
        private readonly listLanguages: ListLanguagesUseCase.Interface | undefined
    ) {
        makeAutoObservable<
            NavigationSettingsPresenterImpl,
            | "notifier"
            | "disposed"
            | "registry"
            | "state"
            | "draft"
            | "segments"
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
            | "segmentProviders"
            | "listLanguages"
        >(this, {
            vm: true,
            notifier: false,
            disposed: false,
            registry: observableRef,
            state: observableRef,
            draft: observableRef,
            segments: observableRef,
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
            segmentProviders: false,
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
            baseUrlMissing: this.baseUrlMissing(),
            generalErrors: this.generalErrors,
            dirty: this.draft?.dirty ?? false,
            saving: this.saving,
            canEdit: this.canEdit(),
            codeChanges: this.codeChangedVm(),
            rebuildAllDisabledReason: this.rebuildStarted ? REBUILD_STARTED_REASON : null,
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

    levelLabel(level: SettingsLevelValues): string {
        if (level.level === "global") {
            return SITE_WIDE_TEXT;
        }
        if (level.level === "language") {
            return this.languageName(level.language ?? "");
        }
        return level.level === "menu" ? "this menu" : "this node";
    }

    async load(): Promise<void> {
        await this.fetch(SettingsScopeId.GLOBAL);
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
        if (this.scopeItems().some(scope => scope.id === id)) {
            this.selectedScopeId = id;
        }
    }

    setValue(key: string, value: unknown): void {
        const draft = this.editableDraft();
        if (!draft) {
            return;
        }
        const scopeId = this.selectedScopeId;
        // Site-wide inherits nothing: an empty value is no value. A language keeps it, so the
        // server's message shows instead of a silent switch to the inherited value.
        if (scopeId === SettingsScopeId.GLOBAL && value === "") {
            draft.remove(scopeId, key);
        } else {
            draft.set(scopeId, key, value);
        }
        this.clearWarning(scopeId, key);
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
        this.clearWarning(this.selectedScopeId, key);
    }

    reset(key: string): void {
        const draft = this.editableDraft();
        if (!draft) {
            return;
        }
        draft.remove(this.selectedScopeId, key);
        this.clearWarning(this.selectedScopeId, key);
    }

    async retrySegments(prefix: string): Promise<void> {
        const provider = this.segmentProviders.find(item => item.prefix === prefix);
        if (!provider) {
            return;
        }
        const list = await this.listSegments(provider);
        if (this.disposed) {
            return;
        }
        runInAction(() => {
            this.segments = this.segments.map(item => (item.prefix === prefix ? list : item));
        });
    }

    cancel(): void {
        if (!this.canEdit() || !this.draft) {
            return;
        }
        this.draft.reset();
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
    }

    private async fetch(scopeId: string): Promise<void> {
        this.loading = true;
        this.loadError = null;
        const settings = this.loadSettings.execute();
        const languages = this.listLanguages ? this.listLanguages.execute() : null;
        // The providers need the loaded fields, so they list as soon as these arrive.
        const segments = settings.then(result => this.listUsedSegments(result));
        const [settingsResult, codeChangesResult, languagesResult, segmentLists] =
            await Promise.all([settings, this.getCodeChanges.execute(), languages, segments]);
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
            this.segments = segmentLists;
            this.codeChanges = codeChangesResult.isOk() ? codeChangesResult.value : null;
            // A failed language read leaves the codes as labels.
            this.languages = languagesResult?.isOk() ? languagesResult.value : null;
            this.errors = {};
            this.generalErrors = [];
            this.warnings = {};
            this.loading = false;
            this.selectedScopeId = this.scopeItems().some(scope => scope.id === scopeId)
                ? scopeId
                : SettingsScopeId.GLOBAL;
        });
    }

    private async listUsedSegments(
        result: Awaited<LoadNavigationSettingsUseCase.Return>
    ): Promise<SettingSegmentList[]> {
        if (result.isFail()) {
            return [];
        }
        const used = result.value.fields
            .filter(field => field.key.includes(WILDCARD))
            .map(field => field.key.slice(0, field.key.indexOf(WILDCARD)));
        const providers = this.segmentProviders.filter(provider => used.includes(provider.prefix));
        return Promise.all(providers.map(provider => this.listSegments(provider)));
    }

    private async listSegments(
        provider: SettingKeySegments.Interface
    ): Promise<SettingSegmentList> {
        const result = await provider.list();
        if (result.isFail()) {
            return {
                prefix: provider.prefix,
                label: provider.label,
                segments: [],
                error: result.error.message
            };
        }
        return {
            prefix: provider.prefix,
            label: provider.label,
            segments: result.value,
            error: null
        };
    }

    private adoptSaved(draft: SettingsDraft, saved: UpdateNavigationSettingsResult): void {
        draft.adopt(saved.settings);
        if (this.state) {
            this.state = { ...this.state, settings: saved.settings, hash: saved.hash };
        }
        this.warnings = SettingsSaveWarnings.from(saved.warnings).byScope;
        this.errors = {};
        this.generalErrors = [];
        this.notifier?.success(SAVED_TEXT);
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
            this.selectFirstScopeWithErrors();
            this.notifier?.error(FIX_ERRORS_TEXT);
            return;
        }
        this.notifier?.error(error.message);
    }

    private selectFirstScopeWithErrors(): void {
        const items = this.scopeItems();
        if (items.find(scope => scope.id === this.selectedScopeId)?.hasErrors) {
            return;
        }
        const first = items.find(scope => scope.hasErrors);
        if (first) {
            this.selectedScopeId = first.id;
        }
    }

    private codeChangedVm(): CodeChangedVm | null {
        if (!this.codeChanges || this.codeChanges.outdatedMenus <= 0) {
            return null;
        }
        const text = CodeChangedText.from(this.codeChanges);
        return { title: text.title(), lines: text.lines(), actionText: text.action() };
    }

    private canEdit(): boolean {
        return this.permissions.canEdit("settings");
    }

    private editableDraft(): SettingsDraft | null {
        return this.canEdit() ? this.draft : null;
    }

    private clearWarning(scopeId: string, key: string): void {
        const byKey = this.warnings[scopeId];
        if (!byKey || !Object.hasOwn(byKey, key)) {
            return;
        }
        const next = { ...byKey };
        delete next[key];
        this.warnings = { ...this.warnings, [scopeId]: next };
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
            hasErrors: Object.keys(this.errors[id] ?? {}).length > 0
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
        const { draft, state } = this;
        if (!draft || !state) {
            return [];
        }
        const scope = this.selectedScope();
        const inherited = scope.level === "language" ? [this.globalLevel(draft)] : [];
        return SettingsSections.from({
            scope,
            fields: state.fields,
            segments: this.segments,
            values: draft.values(this.selectedScopeId),
            inherited,
            cascadeKeys: key => this.cascadeKeys(key),
            levelLabel: level => this.levelLabel(level),
            errors: this.errors[this.selectedScopeId] ?? {},
            warnings: this.warnings[this.selectedScopeId] ?? {},
            readOnly: !this.canEdit()
        }).toList();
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
