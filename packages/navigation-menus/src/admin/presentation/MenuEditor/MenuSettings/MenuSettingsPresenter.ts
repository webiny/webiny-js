import { makeAutoObservable } from "mobx";
import { computed } from "mobx";
import { observableRef } from "mobx";
import { runInAction } from "mobx";
import type React from "react";
import type { SettingInputProps } from "~/admin/config/SettingInputProps.js";
import { SettingsFieldRegistry } from "~/admin/config/SettingsFieldRegistry.js";
import type { SettingContextInput } from "~/admin/config/SettingContextInput.js";
import type { SettingsFieldConfig } from "~/admin/config/types.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { MenuSettingsContext } from "~/admin/domain/settings/MenuSettingsContext.js";
import type { ResolvedSetting } from "~/admin/domain/settings/ResolvedSetting.js";
import type { SettingChainEntry } from "~/admin/domain/settings/SettingChainEntry.js";
import { SettingsLevelChain } from "~/admin/domain/settings/SettingsLevelChain.js";
import type { SettingsFieldInfo } from "~/admin/domain/settings/SettingsFieldInfo.js";
import type { SettingsLevelName } from "~/admin/domain/settings/SettingsLevelValues.js";
import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";
import { LoadMenuSettingsUseCase } from "~/admin/features/LoadMenuSettings/abstractions.js";
import { SettingKeySegments } from "~/admin/features/SettingKeySegments/abstractions.js";
import { matchesSettingsFieldKey } from "~/shared/settingsKeys.js";
import { SettingsSections } from "../../Settings/SettingsSections.js";
import type { SettingSegmentList } from "../../Settings/SettingsSectionsInput.js";
import type { SettingsScope } from "../../Settings/SettingsScope.js";
import type { SettingsSectionVm } from "../../Settings/SettingsSectionVm.js";
import type { EditorHost } from "../EditorHost.js";
import { MenuSettingsPresenter as Abstraction } from "./abstractions.js";
import type { IMenuSettingsPresenter } from "./abstractions.js";
import type { MenuSettingsTab } from "./abstractions.js";
import type { MenuSettingsVm } from "./abstractions.js";
import { DownstreamOverridesText } from "./DownstreamOverridesText.js";

const WILDCARD = ".*";
const BASE_URL_KEY = "baseUrl";
const MENU_WARNING_LEVEL = "menu";
const SITE_WIDE_TEXT = "site-wide";
const THIS_MENU_TEXT = "this menu";
const THIS_NODE_TEXT = "this node";

/** A node with overrides and the keys they check at node level. */
interface OverridingNode {
    title: string;
    keys: string[];
}

class MenuSettingsPresenterImpl implements IMenuSettingsPresenter {
    private host: EditorHost | null = null;
    private disposed = false;
    private registry = SettingsFieldRegistry.from([]);
    private isOpen = false;
    private tab: MenuSettingsTab = "general";
    private context: MenuSettingsContext | null = null;
    private segments: SettingSegmentList[] = [];
    private loading = false;
    private requested = false;
    private error: string | null = null;

    constructor(
        private readonly loadMenuSettings: LoadMenuSettingsUseCase.Interface,
        private readonly segmentProviders: SettingKeySegments.Interface[]
    ) {
        makeAutoObservable<
            MenuSettingsPresenterImpl,
            | "host"
            | "disposed"
            | "registry"
            | "context"
            | "segments"
            | "requested"
            | "loadMenuSettings"
            | "segmentProviders"
        >(this, {
            vm: computed,
            host: observableRef,
            disposed: false,
            registry: observableRef,
            context: observableRef,
            segments: observableRef,
            requested: false,
            loadMenuSettings: false,
            segmentProviders: false
        });
    }

    get vm(): MenuSettingsVm {
        const host = this.host;
        const issues = host?.menuIssues;
        const settingIssues = issues ? Object.keys(issues.settings).length : 0;
        return {
            open: this.isOpen,
            tab: this.tab,
            title: host?.draft.title ?? "",
            titleError: issues?.title ?? null,
            identifier: host?.vm.identifier ?? "",
            contextLoading: this.loading,
            contextError: this.contextError,
            contextReady: this.contextReady,
            baseUrlMissing: this.baseUrlMissing(),
            sections: this.sections,
            downstream: this.downstream(),
            readOnly: this.readOnly(),
            hasErrors: (issues?.title ?? null) !== null || settingIssues > 0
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
        const provider = this.segmentProviders.find(item => item.prefix === prefix);
        if (!provider) {
            return;
        }
        void this.relistSegments(provider);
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
        // An emptied value stays "", so the server's message shows (Decision 7).
        this.host?.setMenuSetting(key, value);
    }

    inputFor(key: string): React.ComponentType<SettingInputProps> {
        return this.registry.inputFor(key);
    }

    contextFor(key: string): Record<string, unknown> | null {
        return this.registry.contextFor(this.contextInput(key, "menu", null));
    }

    levelLabel(level: SettingsLevelValues): string {
        switch (level.level) {
            case "global":
                return SITE_WIDE_TEXT;
            case "language":
                return this.host?.languageLabel(level.language) ?? level.language ?? "";
            case "menu":
                return THIS_MENU_TEXT;
            default:
                return THIS_NODE_TEXT;
        }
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
        const wildcard = fields.find(field => matchesSettingsFieldKey(field.key, settingKey));
        return wildcard ? { ...wildcard, key: settingKey } : null;
    }

    nodeInputFor(settingKey: string): React.ComponentType<SettingInputProps> {
        return this.registry.inputFor(settingKey);
    }

    nodeContextFor(node: EditorNode, settingKey: string): Record<string, unknown> | null {
        return this.registry.contextFor(this.contextInput(settingKey, "node", node));
    }

    nodeEmptyValue(settingKey: string): unknown {
        return this.registry.emptyValue(settingKey);
    }

    dispose(): void {
        this.disposed = true;
    }

    private async load(): Promise<void> {
        const menuId = this.host?.vm.menuId ?? "";
        this.startLoad();
        const result = await this.loadMenuSettings.execute(menuId);
        if (result.isFail()) {
            this.failLoad(result.error.message);
            return;
        }
        // The providers need the loaded fields; one `list()` per provider a field uses.
        const segments = await this.listUsedSegments(result.value);
        this.adoptContext(result.value, segments);
    }

    private startLoad(): void {
        this.loading = true;
        this.error = null;
    }

    private failLoad(message: string): void {
        if (this.disposed) {
            return;
        }
        this.loading = false;
        this.error = message;
    }

    private adoptContext(context: MenuSettingsContext, segments: SettingSegmentList[]): void {
        if (this.disposed) {
            return;
        }
        this.context = context;
        this.segments = segments;
        this.loading = false;
    }

    private async listUsedSegments(context: MenuSettingsContext): Promise<SettingSegmentList[]> {
        const used = context.fields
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

    private async relistSegments(provider: SettingKeySegments.Interface): Promise<void> {
        const list = await this.listSegments(provider);
        if (this.disposed) {
            return;
        }
        runInAction(() => {
            this.segments = this.segments.map(item => (item.prefix === list.prefix ? list : item));
        });
    }

    private readOnly(): boolean {
        return this.host?.vm.readOnly ?? true;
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

    /** Language, then site-wide; a level the API left out is empty (Decision 4). */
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
            segments: this.segments,
            values: host.draft.settings,
            inherited: this.inheritedLevels(),
            cascadeKeys: key => this.menuCascadeKeys(key),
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
        const keys = this.menuCascadeKeys(BASE_URL_KEY);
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
}

export const MenuSettingsPresenter = Abstraction.createImplementation({
    implementation: MenuSettingsPresenterImpl,
    dependencies: [LoadMenuSettingsUseCase, [SettingKeySegments, { multiple: true }]]
});
