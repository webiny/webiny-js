import { makeAutoObservable } from "mobx";
import { compareStructural } from "mobx";
import { computed } from "mobx";
import { observableRef } from "mobx";
import { reaction } from "mobx";
import { runInAction } from "mobx";
import type { IReactionDisposer } from "mobx";
import type React from "react";
import type { SettingInputProps } from "~/admin/config/SettingInputProps.js";
import { SettingsFieldRegistry } from "~/admin/config/SettingsFieldRegistry.js";
import type { SettingContextInput } from "~/admin/config/SettingContextInput.js";
import type { SettingsFieldConfig } from "~/admin/config/types.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { MenuSettingsContext } from "~/admin/domain/settings/MenuSettingsContext.js";
import type { ResolvedSetting } from "~/admin/domain/settings/ResolvedSetting.js";
import type { SettingChainEntry } from "~/admin/domain/settings/SettingChainEntry.js";
import { EffectiveBaseUrl } from "~/admin/domain/settings/EffectiveBaseUrl.js";
import { EffectiveTrailingSlash } from "~/admin/domain/settings/EffectiveTrailingSlash.js";
import type { TrailingSlashMode } from "~/shared/TrailingSlashMode.js";
import { SettingsLevelChain } from "~/admin/domain/settings/SettingsLevelChain.js";
import type { SettingsFieldInfo } from "~/admin/domain/settings/SettingsFieldInfo.js";
import type { SettingsLevelName } from "~/admin/domain/settings/SettingsLevelValues.js";
import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";
import { ChangeMenuSlugUseCase } from "~/admin/features/ChangeMenuSlug/abstractions/index.js";
import { CheckMenuSlugUseCase } from "~/admin/features/CheckMenuSlug/abstractions/index.js";
import { LoadMenuSettingsUseCase } from "~/admin/features/LoadMenuSettings/abstractions/index.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { SettingKeySegments } from "~/admin/features/SettingKeySegments/abstractions.js";
import { SettingsKey } from "~/shared/SettingsKey.js";
import { IdentifierAlert } from "~/admin/presentation/IdentifierCheck/IdentifierAlert.js";
import { IdentifierCheck } from "~/admin/presentation/IdentifierCheck/IdentifierCheck.js";
import { IdentifierFeedback } from "~/admin/presentation/IdentifierCheck/IdentifierFeedback.js";
import type { IdentifierState } from "~/admin/presentation/IdentifierCheck/IdentifierState.js";
import { SettingSegmentsLoader } from "~/admin/presentation/Settings/SettingSegmentsLoader.js";
import { SettingsLevelText } from "~/admin/presentation/Settings/SettingsLevelText.js";
import { SettingsSections } from "~/admin/presentation/Settings/SettingsSections.js";
import { SHARED_REASONS } from "~/admin/domain/sharedReasons.js";
import type { SettingSegmentList } from "~/admin/presentation/Settings/SettingsSectionsInput.js";
import type { SettingsScope } from "~/admin/presentation/Settings/SettingsScope.js";
import type { SettingsSectionVm } from "~/admin/presentation/Settings/SettingsSectionVm.js";
import type { EditorHost } from "~/admin/presentation/MenuEditor/EditorHost.js";
import { MenuSettingsPresenter as Abstraction } from "./abstractions.js";
import type { IdentifierFieldMode } from "./abstractions.js";
import type { IdentifierFieldVm } from "./abstractions.js";
import type { MenuSettingsTab } from "./abstractions.js";
import type { MenuSettingsVm } from "./abstractions.js";
import { DownstreamOverridesText } from "./DownstreamOverridesText.js";
import type { OverrideLabelParts } from "./OverrideLabelParts.js";

const MENU_SETTINGS_LOAD_FAILED_TEXT = "Couldn't load the menu settings.";

const MENU_WARNING_LEVEL = "menu";
const WILDCARD = ".*";
const THIS_MENU_TEXT = "this menu";
const CURRENT_IDENTIFIER: IdentifierState = { kind: "current" };
const SLUG_LOCKED_CODE = "NavigationMenus/MenuGroup/SlugLocked";
const SLUG_TAKEN_CODE = "NavigationMenus/MenuGroup/SlugTaken";
const DUPLICATING_CODE = "NavigationMenus/Menu/Duplicating";
const SAVE_FIRST = "Save your changes first.";
const OPEN_LATEST_FIRST = "Open the latest revision to duplicate.";

/** What the identifier check resets on: the loaded group and its identifier. */
type IdentifierKey = [string, string];

/** A node with overrides and the keys they check at node level. */
interface OverridingNode {
    title: string;
    keys: string[];
}

class MenuSettingsPresenterImpl implements Abstraction.Interface {
    private host: EditorHost | null = null;
    private disposed = false;
    private registry = SettingsFieldRegistry.from([]);
    private isOpen = false;
    private tab: MenuSettingsTab = "general";
    private context: MenuSettingsContext | null = null;
    private readonly segments: SettingSegmentsLoader;
    private loading = false;
    private requested = false;
    private error: string | null = null;
    private readonly identifierCheck: IdentifierCheck;
    /** Resets the identifier check after each editor load and identifier change. */
    private identifierReaction: IReactionDisposer | null = null;
    private changing = false;
    private identifierError: string | null = null;

    constructor(
        private readonly loadMenuSettings: LoadMenuSettingsUseCase.Interface,
        segmentProviders: SettingKeySegments.Interface[],
        checkMenuSlug: CheckMenuSlugUseCase.Interface,
        private readonly changeMenuSlug: ChangeMenuSlugUseCase.Interface,
        private readonly permissions: NavigationMenuPermissions.Interface
    ) {
        this.segments = new SettingSegmentsLoader(segmentProviders);
        this.identifierCheck = new IdentifierCheck(checkMenuSlug);
        makeAutoObservable<
            MenuSettingsPresenterImpl,
            | "host"
            | "disposed"
            | "registry"
            | "context"
            | "segments"
            | "requested"
            | "loadMenuSettings"
            | "identifierCheck"
            | "identifierReaction"
            | "changeMenuSlug"
            | "permissions"
        >(this, {
            vm: computed,
            host: observableRef,
            disposed: false,
            registry: observableRef,
            context: observableRef,
            // Observable itself.
            segments: false,
            requested: false,
            loadMenuSettings: false,
            // Observable itself.
            identifierCheck: false,
            identifierReaction: false,
            changeMenuSlug: false,
            permissions: false
        });
    }

    get vm(): MenuSettingsVm {
        const host = this.host;
        const issues = host?.menuIssues;
        const settingIssues = issues ? Object.keys(issues.settings).length : 0;
        const titleIssues = (issues?.title ?? null) !== null ? 1 : 0;
        const errorCount = titleIssues + settingIssues;
        return {
            open: this.isOpen,
            tab: this.tab,
            title: host?.draft.title ?? "",
            titleError: issues?.title ?? null,
            identifier: this.identifier(),
            contextLoading: this.loading,
            contextError: this.contextError,
            contextReady: this.contextReady,
            baseUrlMissing: this.baseUrlMissing(),
            sections: this.sections,
            downstream: this.downstream(),
            readOnly: this.readOnly(),
            errorCount,
            errorCountText: errorCount === 1 ? "1 error" : `${errorCount} errors`
        };
    }

    get contextError(): string | null {
        return this.error;
    }

    get contextReady(): boolean {
        return this.context !== null;
    }

    attach(host: EditorHost): void {
        this.host = host;
        this.identifierReaction?.();
        // A load (or a change) brings the group's identifier: the check starts over from it.
        this.identifierReaction = reaction(
            (): IdentifierKey => [host.vm.groupId, host.vm.identifier],
            ([groupId, slug]) => this.identifierCheck.reset(slug, slug, groupId || null),
            { equals: compareStructural }
        );
    }

    setRegistrations(configs: SettingsFieldConfig[]): void {
        this.registry = SettingsFieldRegistry.from(configs);
    }

    setTitle(title: string): void {
        if (this.readOnly()) {
            return;
        }
        this.host?.setTitle(title);
    }

    setIdentifier(value: string): void {
        if (this.disposed || this.identifier().readOnly || this.changing) {
            return;
        }
        this.identifierError = null;
        this.identifierCheck.set(value);
    }

    async changeIdentifier(): Promise<void> {
        const host = this.host;
        if (!host || !this.identifier().canChange) {
            return;
        }
        const slug = this.identifierCheck.value;
        this.changing = true;
        this.identifierError = null;

        // The group record is not part of the revision: the token, the draft and Save stay.
        const result = await this.changeMenuSlug.execute(host.vm.groupId, slug);
        if (this.disposed) {
            return;
        }
        if (result.isFail()) {
            const error = result.error;
            runInAction(() => {
                this.changing = false;
                if (error.is(SLUG_LOCKED_CODE)) {
                    host.identifierLocked();
                    const current = host.vm.identifier;
                    this.identifierCheck.reset(current, current, host.vm.groupId);
                    return;
                }
                if (error.is(SLUG_TAKEN_CODE)) {
                    this.identifierCheck.recheck();
                    return;
                }
                if (error.is(DUPLICATING_CODE)) {
                    this.identifierError = SHARED_REASONS.duplicating;
                    return;
                }
                this.identifierError = error.message;
            });
            return;
        }
        const group = result.value;
        runInAction(() => {
            this.changing = false;
            host.identifierChanged(group);
        });
        const text = MenuSettingsPresenterImpl.identifierChangedText(group.slug);
        host.notifier?.success(text);
    }

    openDuplicate(): void {
        const identifier = this.identifier();
        if (identifier.mode !== "locked" || identifier.duplicateDisabledReason !== null) {
            return;
        }
        // The dialog opens over the editor, not over the drawer.
        this.isOpen = false;
        this.host?.openDuplicate();
    }

    open(): void {
        this.isOpen = true;
        this.ensureContext();
    }

    close(): void {
        this.isOpen = false;
    }

    setTab(tab: MenuSettingsTab): void {
        this.tab = tab;
    }

    ensureContext(): void {
        if (this.requested) {
            return;
        }
        this.requested = true;
        void this.load();
    }

    retry(): void {
        if (this.loading || this.context !== null) {
            return;
        }
        void this.load();
    }

    retrySegments(prefix: string): void {
        void this.segments.retry(prefix);
    }

    setOwn(key: string): void {
        if (this.readOnly() || !this.host) {
            return;
        }
        const keys = this.menuCascadeKeys(key);
        const resolved = SettingsLevelChain.from(this.menuLevels()).resolve(keys);
        const value = resolved ? resolved.value : this.registry.emptyValue(key);
        this.host.setMenuSetting(key, value);
    }

    reset(key: string): void {
        if (this.readOnly()) {
            return;
        }
        this.host?.removeMenuSetting(key);
    }

    setValue(key: string, value: unknown): void {
        if (this.readOnly()) {
            return;
        }
        // An emptied value stays "", so the server's message shows.
        this.host?.setMenuSetting(key, value);
    }

    inputFor(key: string): React.ComponentType<SettingInputProps> {
        return this.registry.inputFor(key);
    }

    contextFor(key: string): Record<string, unknown> | null {
        return this.registry.contextFor(this.contextInput(key, "menu", null));
    }

    levelLabel(level: SettingsLevelValues): string {
        const languageName = this.host?.languageLabel(level.language) ?? level.language ?? "";
        return SettingsLevelText.from(level.level, languageName).text;
    }

    inheritedFor(node: EditorNode, settingKey: string): ResolvedSetting | null {
        const keys = this.nodeCascadeKeys(node, settingKey);
        return SettingsLevelChain.from(this.menuLevels()).resolve(keys);
    }

    chainFor(node: EditorNode, settingKey: string): SettingChainEntry[] {
        const keys = this.nodeCascadeKeys(node, settingKey);
        return SettingsLevelChain.from(this.menuLevels()).entries(keys);
    }

    fieldFor(settingKey: string): SettingsFieldInfo | null {
        const fields = this.context?.fields ?? [];
        const exact = fields.find(field => field.key === settingKey);
        if (exact) {
            return exact;
        }
        const wildcard = fields.find(field => SettingsKey.matchesFieldKey(field.key, settingKey));
        return wildcard ? { ...wildcard, key: settingKey } : null;
    }

    overrideLabelParts(node: EditorNode, settingKey: string): OverrideLabelParts {
        const own: OverrideLabelParts = {
            field: this.fieldFor(settingKey)?.label ?? settingKey,
            segment: null
        };
        const fields = this.context?.fields ?? [];
        const [firstKey] = this.nodeCascadeKeys(node, settingKey);
        if (!firstKey) {
            return own;
        }
        const wildcard = fields.find(
            field =>
                field.key.split(".").includes("*") &&
                SettingsKey.matchesFieldKey(field.key, firstKey)
        );
        if (!wildcard) {
            return own;
        }
        const wildcardIndex = wildcard.key.indexOf(WILDCARD);
        const prefix = wildcard.key.slice(0, wildcardIndex);
        const position = wildcard.key.split(".").indexOf("*");
        const segmentValue = firstKey.split(".")[position];
        const list = this.segments.segments.find(item => item.prefix === prefix);
        const segment = list?.segments.find(item => item.value === segmentValue);
        if (!segment) {
            return { field: wildcard.label, segment: null };
        }
        return { field: wildcard.label, segment: segment.label };
    }

    nodeInputFor(settingKey: string): React.ComponentType<SettingInputProps> {
        return this.registry.inputFor(settingKey);
    }

    nodeContextFor(node: EditorNode, settingKey: string): Record<string, unknown> | null {
        return this.registry.contextFor(this.contextInput(settingKey, "node", node));
    }

    valueLabelsFor(settingKey: string): Record<string, string> | null {
        return this.registry.valueLabelsFor(settingKey);
    }

    baseUrlFor(node: EditorNode | null): string | null {
        if (!this.context) {
            return null;
        }
        const values = this.cascadeValues(node, EffectiveBaseUrl.KEY);
        return EffectiveBaseUrl.from(values).value();
    }

    trailingSlashFor(node: EditorNode | null): TrailingSlashMode | null {
        if (!this.context) {
            return null;
        }
        const values = this.cascadeValues(node, EffectiveTrailingSlash.KEY);
        return EffectiveTrailingSlash.from(values).value();
    }

    private cascadeValues(node: EditorNode | null, key: string): unknown[] {
        let keys = this.menuCascadeKeys(key);
        if (node) {
            keys = this.nodeCascadeKeys(node, key);
        }
        const entries = SettingsLevelChain.from(this.menuLevels()).entries(keys);
        return entries.filter(entry => entry.key !== null).map(entry => entry.value);
    }

    nodeEmptyValue(settingKey: string): unknown {
        return this.registry.emptyValue(settingKey);
    }

    dispose(): void {
        this.disposed = true;
        this.segments.dispose();
        // The reaction goes first: a reset would make the check live again.
        this.identifierReaction?.();
        this.identifierReaction = null;
        this.identifierCheck.dispose();
    }

    private async load(): Promise<void> {
        const menuId = this.host?.vm.menuId ?? "";
        this.startLoad();
        const result = await this.loadMenuSettings.execute(menuId);
        if (result.isFail()) {
            this.failLoad();
            return;
        }
        // The providers need the loaded fields; one `list()` per provider a field uses.
        const segments = await this.segments.listUsed(result.value.fields);
        this.adoptContext(result.value, segments);
    }

    private startLoad(): void {
        this.loading = true;
        this.error = null;
    }

    private failLoad(): void {
        if (this.disposed) {
            return;
        }
        this.loading = false;
        this.error = MENU_SETTINGS_LOAD_FAILED_TEXT;
    }

    private adoptContext(context: MenuSettingsContext, segments: SettingSegmentList[]): void {
        if (this.disposed) {
            return;
        }
        this.context = context;
        this.segments.adopt(segments);
        this.loading = false;
    }

    // A save blocks the drawer too: it portals out of the editor's inert content.
    private readOnly(): boolean {
        const vm = this.host?.vm;
        if (!vm) {
            return true;
        }
        return vm.readOnly || vm.saving;
    }

    private identifierMode(): IdentifierFieldMode {
        if (this.host?.vm.isCopy) {
            return "copy";
        }
        return this.host?.vm.slugLocked ? "locked" : "editable";
    }

    /** The identifier field; the vm and the identifier commands read it. */
    private identifier(): IdentifierFieldVm {
        const mode = this.identifierMode();
        const editable = mode === "editable";
        const readOnly = !editable || this.readOnly();
        const check = this.identifierCheck;
        const state = editable ? check.state : CURRENT_IDENTIFIER;
        const feedback = IdentifierFeedback.from(state, undefined);
        const alert = IdentifierAlert.from(this.identifierError, state);
        return {
            value: editable ? check.value : (this.host?.vm.identifier ?? ""),
            mode,
            state,
            feedback: feedback.toVm(),
            readOnly,
            changing: this.changing,
            error: this.identifierError,
            alert: alert.message,
            canChange: !readOnly && !this.changing && check.available,
            duplicateDisabledReason: mode === "locked" ? this.duplicateDisabledReason() : null
        };
    }

    /**
     * The duplicate copies the saved latest revisions: a revision view opens the latest first and
     * a dirty editor saves first.
     */
    private duplicateDisabledReason(): string | null {
        if (!this.permissions.canCreate("menu")) {
            return SHARED_REASONS.notAllowedToCreate;
        }
        const vm = this.host?.vm;
        if (vm?.viewingRevision) {
            return OPEN_LATEST_FIRST;
        }
        if (vm?.duplicating) {
            return SHARED_REASONS.duplicating;
        }
        if (vm?.dirty) {
            return SAVE_FIRST;
        }
        return null;
    }

    private language(): string | null {
        return this.host?.vm.language ?? null;
    }

    private contextInput(
        settingKey: string,
        level: SettingsLevelName,
        node: EditorNode | null
    ): SettingContextInput {
        return { settingKey, level, language: this.language(), node };
    }

    private menuCascadeKeys(key: string): string[] {
        return this.registry.cascadeKeys(this.contextInput(key, "menu", null));
    }

    private nodeCascadeKeys(node: EditorNode, settingKey: string): string[] {
        return this.registry.cascadeKeys(this.contextInput(settingKey, "node", node));
    }

    private menuLevel(): SettingsLevelValues {
        return {
            level: "menu",
            language: this.language(),
            values: this.host?.draft.settings ?? {}
        };
    }

    /** Language, then site-wide; a level the API left out is empty. */
    private inheritedLevels(): SettingsLevelValues[] {
        const levels = this.context?.levels ?? [];
        const language = this.language();
        const global: SettingsLevelValues = {
            level: "global",
            language: null,
            values: levels.find(level => level.level === "global")?.values ?? {}
        };
        if (language === null) {
            return [global];
        }
        const languageLevel: SettingsLevelValues = {
            level: "language",
            language,
            values: levels.find(level => level.level === "language")?.values ?? {}
        };
        return [languageLevel, global];
    }

    private menuLevels(): SettingsLevelValues[] {
        return [this.menuLevel(), ...this.inheritedLevels()];
    }

    private scope(): SettingsScope {
        return { level: "menu", language: this.language(), label: THIS_MENU_TEXT };
    }

    private warnings(): Record<string, string[]> {
        const byKey: Record<string, string[]> = {};
        for (const warning of this.host?.saveWarnings ?? []) {
            if (warning.level !== MENU_WARNING_LEVEL) {
                continue;
            }
            byKey[warning.key] = [...(byKey[warning.key] ?? []), warning.message];
        }
        return byKey;
    }

    /** Computed once per change; the vm and the downstream lines both read it. */
    private get sections(): SettingsSectionVm[] {
        const { host, context } = this;
        if (!host || !context) {
            return [];
        }
        return SettingsSections.from({
            scope: this.scope(),
            fields: context.fields,
            segments: this.segments.segments,
            values: host.draft.settings,
            inherited: this.inheritedLevels(),
            cascadeKeys: key => this.menuCascadeKeys(key),
            valueLabels: key => this.registry.valueLabelsFor(key),
            baseUrl: this.baseUrlFor(null),
            trailingSlash: this.trailingSlashFor(null),
            // The drawer shows the segment items as plain rows: no open item.
            changedItemKey: null,
            levelLabel: level => this.levelLabel(level),
            errors: host.menuIssues.settings,
            warnings: this.warnings(),
            readOnly: this.readOnly()
        }).toList();
    }

    private baseUrlMissing(): boolean {
        if (!this.context) {
            return false;
        }
        const keys = this.menuCascadeKeys(EffectiveBaseUrl.KEY);
        const resolved = SettingsLevelChain.from(this.menuLevels()).resolve(keys);
        if (!resolved) {
            return true;
        }
        return resolved.value === null || resolved.value === "";
    }

    /** A node counts for a row when it overrides a setting whose node-level keys hold the row key. */
    private downstream(): Record<string, string> {
        const host = this.host;
        if (!host || !this.context) {
            return {};
        }
        const overriding = this.overridingNodes(host.vm.tree);
        const rowKeys = this.sections.flatMap(section => [
            ...section.rows.map(row => row.key),
            ...section.segmentGroups.flatMap(group =>
                group.items.flatMap(item => item.rows.map(row => row.key))
            )
        ]);
        const downstream: Record<string, string> = {};
        for (const rowKey of rowKeys) {
            const titles = overriding
                .filter(entry => entry.keys.includes(rowKey))
                .map(entry => entry.title);
            const text = DownstreamOverridesText.from(titles).text;
            if (text !== null) {
                downstream[rowKey] = text;
            }
        }
        return downstream;
    }

    /** Every node with an override, in tree order, with the keys its overrides check. */
    private overridingNodes(tree: EditorNode[]): OverridingNode[] {
        const nodeTypes = this.host?.vm.nodeTypes ?? [];
        const result: OverridingNode[] = [];
        const walk = (nodes: EditorNode[]): void => {
            for (const node of nodes) {
                const nodeType = nodeTypes.find(item => item.type === node.type);
                const overrides = node.overrides ?? {};
                const settings = (nodeType?.overridableSettings ?? []).filter(item =>
                    Object.hasOwn(overrides, item.overrideKey)
                );
                const keys = settings.flatMap(item => this.nodeCascadeKeys(node, item.settingKey));
                if (keys.length > 0) {
                    const title = node.title || nodeType?.label || node.type;
                    result.push({ title, keys });
                }
                walk(node.children);
            }
        };
        walk(tree);
        return result;
    }

    private static identifierChangedText(slug: string): string {
        return `Identifier changed. The website loads this menu as ${slug}.`;
    }
}

export const MenuSettingsPresenter = Abstraction.createImplementation({
    implementation: MenuSettingsPresenterImpl,
    dependencies: [
        LoadMenuSettingsUseCase,
        [SettingKeySegments, { multiple: true }],
        CheckMenuSlugUseCase,
        ChangeMenuSlugUseCase,
        NavigationMenuPermissions
    ]
});
