import { makeAutoObservable } from "mobx";
import { compareStructural } from "mobx";
import { computed } from "mobx";
import { observableRef } from "mobx";
import { observableShallow } from "mobx";
import { reaction } from "mobx";
import type { IReactionDisposer } from "mobx";
import type React from "react";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/index.js";
import type { IFormModel } from "@webiny/app-admin/features/formModel/index.js";
import type { SettingInputProps } from "~/admin/config/SettingInputProps.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import { EditorTree } from "~/admin/domain/menuTree/EditorTree.js";
import { NodeTarget } from "~/admin/domain/menuTree/NodeTarget.js";
import type { NodeTargetInput } from "~/admin/domain/menuTree/NodeTarget.js";
import type { NodeFieldsData } from "~/admin/domain/NodeFieldDefinition.js";
import type { OverridableSetting } from "~/admin/domain/OverridableSetting.js";
import type { SettingChainEntry } from "~/admin/domain/settings/SettingChainEntry.js";
import type { SettingsFieldInfo } from "~/admin/domain/settings/SettingsFieldInfo.js";
import { TextSettingInput } from "~/admin/settingsFields/TextSettingInput.js";
import { SettingRow } from "~/admin/presentation/Settings/SettingRow.js";
import type { SettingRowVm } from "~/admin/presentation/Settings/SettingRowVm.js";
import type { EditorNodeType } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { EditorHost } from "~/admin/presentation/MenuEditor/EditorHost.js";
import type { NodeValidationIssues } from "~/admin/presentation/MenuEditor/ValidationIssues.js";
import { EditorNodeTypeGroups } from "~/admin/presentation/MenuEditor/EditorNodeTypeGroups.js";
import { NodeFormPresenter as Abstraction } from "./abstractions.js";
import type { NodeFormKind } from "./abstractions.js";
import type { NodeFormVm } from "./abstractions.js";
import type { NodePlacement } from "./abstractions.js";
import type { NodePlacementVm } from "./abstractions.js";
import type { NodeTypeOption } from "./abstractions.js";
import { ExtensionValue } from "./ExtensionValue.js";
import { FlaggedText } from "./FlaggedText.js";
import { NodeCopy } from "./NodeCopy.js";
import { NodeFieldsForm } from "./NodeFieldsForm.js";
import type { NodeCopyVm } from "./NodeCopyVm.js";
import type { MissingSetting } from "./MissingSetting.js";
import type { NodeOverridesVm } from "./NodeOverridesVm.js";
import { PreviewFieldErrors } from "./PreviewFieldErrors.js";
import { QueryInvalidState } from "./QueryInvalidState.js";

const PATH_SEPARATOR = " › ";
// The Title's key among the issue keys; the data form's own `title` key does not count.
const TITLE_KEY = "title";
const NO_ISSUES: NodeValidationIssues = {
    title: null,
    data: {},
    extensions: {},
    overrides: {},
    other: []
};
const PLACEMENT_LABEL = "Show items";
const ITEM_NOUN = "items";
const UPDATES_BY_ITSELF_TEXT = "Updates by itself";
const THIS_NODE_TEXT = "this node";
const NODE_WARNING_LEVEL = "node";

/** What the custom fields form is built from; a change of any of them builds it again. */
interface FormKey {
    nodeId: string | null;
    extensions: Record<string, unknown> | null;
    readOnly: boolean;
    known: boolean;
    nodeFields: NodeFieldsData | null;
    /** A node from the original in a copy: its non-translatable fields are disabled. */
    lock: boolean;
}

/** The custom field issues of the current form. */
interface IssuesKey {
    form: IFormModel | null;
    extensions: Record<string, string>;
}

/** A data form's target title, for the node type and data it was read for. */
interface TargetTitle {
    type: string;
    data: Record<string, unknown>;
    title: string | null;
}

/** The selected node's type; a change on the same node drops its target title. */
interface SelectedTypeKey {
    nodeId: string | null;
    type: string | null;
}

class NodeFormPresenterImpl implements Abstraction.Interface {
    private host: EditorHost | null = null;
    private form: IFormModel | null = null;
    private typeChangeRefusal: string | null = null;
    /** The extensions this form wrote last: the tree change they cause keeps the form. */
    private lastWritten: Record<string, unknown> | null = null;
    /** `setErrors` put custom field issues on the current form. */
    private errorsShown = false;
    private targetTitles = new Map<string, TargetTitle>();
    private disposers: IReactionDisposer[] = [];

    constructor(private readonly formModelFactory: FormModelFactory.Interface) {
        makeAutoObservable<
            NodeFormPresenterImpl,
            | "host"
            | "form"
            | "typeChangeRefusal"
            | "lastWritten"
            | "errorsShown"
            | "targetTitles"
            | "disposers"
            | "formModelFactory"
        >(this, {
            vm: computed,
            host: observableRef,
            form: observableRef,
            typeChangeRefusal: true,
            lastWritten: false,
            errorsShown: false,
            targetTitles: observableShallow,
            disposers: false,
            formModelFactory: false
        });
    }

    get vm(): NodeFormVm {
        const host = this.host;
        const typeOptions = this.typeOptions();
        const node = this.selectedNode();
        if (!host || !node) {
            return {
                node: null,
                kind: "readOnly",
                typeLabel: "",
                headerTag: "",
                showAddChild: false,
                typeIcon: null,
                breadcrumb: "",
                typeOptions,
                typeChangeRefusal: null,
                titleRequired: false,
                showOpenIn: false,
                issues: NO_ISSUES,
                issueKeys: [],
                queryInvalid: null,
                customFieldsForm: null,
                customFieldsCount: 0,
                placement: null,
                titleTag: null,
                titlePlaceholder: "",
                titleDescription: undefined,
                copyNote: null,
                copy: null,
                flaggedText: "",
                overrides: null
            };
        }
        const nodeType = this.nodeType(node.type);
        const config = nodeType?.config ?? null;
        const kind = this.kind(nodeType);
        const issues = NodeFormPresenterImpl.issues(host, node);
        const dataKeys = Object.keys(issues.data)
            .filter(key => issues.data[key] !== undefined)
            .map(key => key.split(".")[0])
            .filter(key => key !== TITLE_KEY);
        const keys = [...dataKeys, ...host.unfinishedKeys];
        const issueKeys = [...new Set(keys)];
        if (issues.title !== null) {
            issueKeys.push(TITLE_KEY);
        }
        const copy = this.copy(host, node);
        let flaggedText = "";
        if (host.copyEditor.vm.reviewActive) {
            flaggedText = FlaggedText.from(host.copyEditor.vm.flaggedPosition).toString();
        }
        let copyNote: string | null = null;
        // Only where sync replaces something in the form: the data form or the placement.
        if (host.vm.isCopy && node.sourceNodeId && (config?.form || nodeType?.expands)) {
            copyNote = NodeFormPresenterImpl.copyNoteText(host.vm.sourceLanguageLabel ?? "");
        }
        const buildIssues = host.nodeBuildIssues(node.id);
        const dataUnchanged = host.isNodeDataUnchanged(node.id);
        const queryInvalid = QueryInvalidState.of({
            buildIssues,
            // Kept while a newer request loads and after a failed request.
            preview: host.listPreview.vm.signal,
            publishedIsLatest:
                host.vm.publishedRevisionId !== null &&
                host.vm.publishedRevisionId === host.vm.latestRevisionId,
            dataUnchanged,
            placement: node.expandPlacement === "inline" ? "inline" : "children",
            itemNoun: config?.itemNoun ?? ITEM_NOUN,
            previewAvailable: host.listPreview.vm.visible
        });
        const breadcrumb = EditorTree.nodePath(host.vm.tree, node.id)
            .map(ancestor => host.nodeLabel(ancestor))
            .join(PATH_SEPARATOR);
        return {
            node,
            kind,
            typeLabel: this.typeLabel(node.type),
            headerTag: nodeType?.expands ? UPDATES_BY_ITSELF_TEXT : this.typeLabel(node.type),
            showAddChild: !nodeType?.expands,
            typeIcon: config?.icon ?? null,
            breadcrumb,
            typeOptions,
            typeChangeRefusal: this.typeChangeRefusal,
            // Required by default with a registration, not without one.
            titleRequired: config ? (config.titleRequired?.(node) ?? true) : false,
            showOpenIn: !(config?.linkless ?? false),
            issues,
            issueKeys,
            queryInvalid,
            customFieldsForm: this.form,
            customFieldsCount: host.vm.nodeFields.fields.length,
            placement: NodeFormPresenterImpl.placement(node, nodeType),
            titleTag: config?.titleFallbackTag && !node.title ? config.titleFallbackTag : null,
            titlePlaceholder: config?.titleFallbackTag ? this.loadedTitle(node) : "",
            titleDescription: copy?.wasText ?? config?.titleDescription?.(node),
            copyNote,
            copy,
            flaggedText,
            overrides: NodeFormPresenterImpl.overrides(
                host,
                node,
                nodeType,
                kind === "readOnly",
                issues
            )
        };
    }

    attach(host: EditorHost): void {
        this.host = host;
        this.watch();
    }

    setType(type: string): void {
        const node = this.selectedNode();
        if (!this.host || !node || !this.nodeType(type)) {
            return;
        }
        this.typeChangeRefusal = this.host.changeNodeType(node.id, type);
    }

    setTitle(title: string): void {
        this.patch(id => this.host?.updateNode(id, { title }));
    }

    setData(data: Record<string, unknown>, targetTitle?: string | null): void {
        if (this.vm.kind !== "editable") {
            return;
        }
        // A form may report its data on every render; equal data must not render it again.
        if (compareStructural(this.selectedNode()?.data, data)) {
            return;
        }
        this.patch(id => {
            this.host?.updateNode(id, { data, targetTitle: targetTitle || undefined });
            // A form reports a picked target's title before its data.
            if (targetTitle) {
                this.setTargetTitle(id, targetTitle);
            }
        });
    }

    setExpandPlacement(value: NodePlacement): void {
        if (!this.vm.placement) {
            return;
        }
        this.patch(id =>
            this.host?.updateNode(id, {
                expandPlacement: value === "inline" ? "inline" : undefined
            })
        );
    }

    setTargetTitle(nodeId: string, title: string | null, readFor?: NodeTargetInput): void {
        const node = this.host ? EditorTree.findNode(this.host.vm.tree, nodeId) : null;
        if (!node) {
            return;
        }
        const target = readFor ?? node;
        const stored = this.targetTitles.get(nodeId);
        // A form may report on every render; an unchanged title must not render it again.
        if (stored && stored.title === title && NodeTarget.equals(stored, target)) {
            return;
        }
        this.targetTitles.set(nodeId, { type: target.type, data: target.data, title });
    }

    loadedTitle(node: EditorNode): string {
        const entry = this.targetTitles.get(node.id);
        if (!entry || !NodeTarget.equals(entry, node)) {
            return "";
        }
        return entry.title ?? "";
    }

    setOpenInNewTab(on: boolean): void {
        this.patch(id => this.host?.updateNode(id, { openIn: on ? "blank" : undefined }));
    }

    setVisible(visible: boolean): void {
        this.patch(id => this.host?.updateNode(id, { hidden: visible ? undefined : true }));
    }

    setOverride(overrideKey: string, value: unknown): void {
        const node = this.selectedNode();
        if (!node || !this.overridableSetting(node, overrideKey)) {
            return;
        }
        const current = node.overrides ?? {};
        const owned = Object.hasOwn(current, overrideKey);
        // An input may report its value on every render; an unchanged value keeps its warnings.
        const unchanged = owned && compareStructural(current[overrideKey], value);
        if (value === undefined ? !owned : unchanged) {
            return;
        }
        const overrides = { ...current };
        if (value === undefined) {
            delete overrides[overrideKey];
        } else {
            overrides[overrideKey] = value;
        }
        const next = Object.keys(overrides).length > 0 ? overrides : undefined;
        this.patch(id => {
            this.host?.overrideChanged(id, overrideKey);
            this.host?.updateNode(id, { overrides: next });
        });
    }

    setOwnOverride(overrideKey: string): void {
        const host = this.host;
        const node = this.selectedNode();
        const setting = node ? this.overridableSetting(node, overrideKey) : null;
        if (!host || !node || !setting) {
            return;
        }
        const inherited = host.menuSettings.inheritedFor(node, setting.settingKey);
        let value = host.menuSettings.nodeEmptyValue(setting.settingKey);
        if (inherited) {
            value = inherited.value;
        }
        this.setOverride(overrideKey, value);
    }

    inputFor(overrideKey: string): React.ComponentType<SettingInputProps> {
        const host = this.host;
        if (!host) {
            return TextSettingInput;
        }
        const node = this.selectedNode();
        const setting = node ? this.overridableSetting(node, overrideKey) : null;
        return host.menuSettings.nodeInputFor(setting?.settingKey ?? overrideKey);
    }

    contextFor(overrideKey: string): Record<string, unknown> | null {
        const host = this.host;
        const node = this.selectedNode();
        const setting = node ? this.overridableSetting(node, overrideKey) : null;
        if (!host || !node || !setting) {
            return null;
        }
        return host.menuSettings.nodeContextFor(node, setting.settingKey);
    }

    reset(): void {
        this.form = null;
        this.typeChangeRefusal = null;
        this.lastWritten = null;
        this.errorsShown = false;
        this.targetTitles.clear();
        // A view mounted again (StrictMode, Fast Refresh) loads again on the same presenter.
        if (this.host && this.disposers.length === 0) {
            this.watch();
        }
    }

    dispose(): void {
        for (const dispose of this.disposers) {
            dispose();
        }
        this.disposers = [];
    }

    /** The form and issue reactions; `reset` creates them again after a `dispose`. */
    private watch(): void {
        this.disposers.push(
            reaction(
                () => this.formKey(),
                (key, previous) => this.buildForm(key, previous),
                { equals: NodeFormPresenterImpl.sameFormKey, fireImmediately: true }
            ),
            reaction(
                () => this.issuesKey(),
                key => this.showIssues(key),
                { equals: NodeFormPresenterImpl.sameIssuesKey, fireImmediately: true }
            ),
            reaction(
                () => this.selectedTypeKey(),
                (key, previous) => this.dropTargetTitle(key, previous),
                { equals: NodeFormPresenterImpl.sameSelectedTypeKey }
            ),
            // One menu settings load per editor visit; `ensureContext` reuses a started one.
            reaction(
                () => this.needsSettingsContext(),
                needs => {
                    if (needs) {
                        this.host?.menuSettings.ensureContext();
                    }
                },
                { fireImmediately: true }
            )
        );
    }

    /** Title, data, open-in and visibility: not for an unknown type or a read-only editor. */
    private patch(apply: (id: string) => void): void {
        const { node, kind } = this.vm;
        if (!node || kind === "unknown" || kind === "readOnly") {
            return;
        }
        apply(node.id);
    }

    private buildForm(key: FormKey, previous: FormKey | undefined): void {
        const ownWrite =
            previous !== undefined &&
            previous.nodeId === key.nodeId &&
            previous.readOnly === key.readOnly &&
            previous.known === key.known &&
            previous.nodeFields === key.nodeFields &&
            previous.lock === key.lock &&
            key.extensions !== null &&
            key.extensions === this.lastWritten;
        if (ownWrite) {
            return;
        }
        if (previous === undefined || previous.nodeId !== key.nodeId) {
            this.typeChangeRefusal = null;
        }
        this.lastWritten = null;
        this.errorsShown = false;
        const { nodeId, nodeFields } = key;
        if (nodeId === null || !key.known || !nodeFields || nodeFields.fields.length === 0) {
            this.form = null;
            return;
        }
        const config = NodeFieldsForm.config(
            nodeFields,
            key.extensions ?? {},
            key.readOnly,
            (fieldId, value) => this.writeField(nodeId, fieldId, value),
            key.lock
        );
        this.form = this.formModelFactory.create(config);
    }

    /** Server issues of `extensions.<fieldId>`; the keys stay whole (a nested path included). */
    private showIssues(key: IssuesKey): void {
        const { form } = key;
        if (!form) {
            return;
        }
        const errors = Object.entries(key.extensions).map(([path, message]) => ({
            path,
            message
        }));
        if (errors.length === 0 && !this.errorsShown) {
            return;
        }
        form.setErrors(errors);
        this.errorsShown = errors.length > 0;
    }

    private writeField(nodeId: string, fieldId: string, value: unknown): void {
        const host = this.host;
        if (!host) {
            return;
        }
        const definition = host.vm.nodeFields.fields.find(item => item.fieldId === fieldId);
        const node = EditorTree.findNode(host.vm.tree, nodeId);
        if (!definition || !node) {
            return;
        }
        const extensions = ExtensionValue.write(definition, value, node.extensions);
        this.lastWritten = extensions;
        host.updateNode(nodeId, { extensions });
    }

    /**
     * The save issues, with the selected node's preview field errors under them (save issues win
     * per key); nothing from a preview that is not ready.
     */
    private static issues(host: EditorHost, node: EditorNode): NodeValidationIssues {
        let saved = NO_ISSUES;
        if (Object.hasOwn(host.vm.nodeIssues, node.id)) {
            saved = host.vm.nodeIssues[node.id];
        }
        const preview = host.listPreview.vm;
        if (!preview.visible || preview.notReady !== null || preview.issues.length === 0) {
            return saved;
        }
        const fromPreview = PreviewFieldErrors.of(node.id, preview.issues);
        return {
            ...saved,
            title: saved.title ?? fromPreview.title,
            data: { ...fromPreview.data, ...saved.data }
        };
    }

    private static overrides(
        host: EditorHost,
        node: EditorNode,
        nodeType: EditorNodeType | null,
        readOnly: boolean,
        issues: NodeValidationIssues
    ): NodeOverridesVm | null {
        const settings = nodeType?.overridableSettings ?? [];
        if (settings.length === 0) {
            return null;
        }
        const { contextReady, contextError } = host.menuSettings;
        const canOpenSettings = host.vm.canReadSettings;
        if (!contextReady) {
            return {
                loading: contextError === null,
                error: contextError,
                rows: [],
                missing: [],
                canOpenSettings
            };
        }
        const rows = settings.map(setting =>
            NodeFormPresenterImpl.overrideRow(host, node, setting, readOnly, issues)
        );
        const missingSettings = settings.filter((_, index) => {
            const row = rows[index];
            return !row.set && row.chain.every(entry => !entry.used);
        });
        const missing = missingSettings.map((setting): MissingSetting => {
            const parts = host.menuSettings.overrideLabelParts(node, setting.settingKey);
            return { field: parts.field, segment: parts.segment ?? nodeType?.label ?? node.type };
        });
        return {
            loading: false,
            error: null,
            rows,
            missing,
            canOpenSettings
        };
    }

    /**
     * A node row (node scope): the node's own entry, keyed by `overrideKey`, goes in
     * front of the inherited chain and wins when the node owns the key.
     */
    private static overrideRow(
        host: EditorHost,
        node: EditorNode,
        setting: OverridableSetting,
        readOnly: boolean,
        issues: NodeValidationIssues
    ): SettingRowVm {
        const { overrideKey, settingKey } = setting;
        const { menuSettings } = host;
        const language = host.vm.language;
        const overrides = node.overrides ?? {};
        const owned = Object.hasOwn(overrides, overrideKey);
        const ownValue = owned ? overrides[overrideKey] : undefined;
        const nodeEntry: SettingChainEntry = {
            level: { level: "node", language, values: overrides },
            key: owned ? overrideKey : null,
            value: ownValue,
            used: owned
        };
        const inherited = menuSettings
            .chainFor(node, settingKey)
            .map(entry => ({ ...entry, used: !owned && entry.used }));
        // The last save's node warnings of the override; the host drops them on a change.
        const warnings = host.saveWarnings
            .filter(
                warning =>
                    warning.level === NODE_WARNING_LEVEL &&
                    warning.nodeId === node.id &&
                    warning.key === overrideKey
            )
            .map(warning => warning.message);
        const fallbackField: SettingsFieldInfo = {
            key: settingKey,
            label: settingKey,
            group: "",
            description: null
        };
        const field = menuSettings.fieldFor(settingKey) ?? fallbackField;
        const parts = menuSettings.overrideLabelParts(node, settingKey);
        let label = parts.field;
        if (parts.segment) {
            label = `${parts.field} (${parts.segment})`;
        }
        return SettingRow.from({
            key: overrideKey,
            field: { ...field, label },
            scope: { level: "node", language, label: THIS_NODE_TEXT },
            ownValue,
            owned,
            chain: [nodeEntry, ...inherited],
            levelLabel: level => menuSettings.levelLabel(level),
            valueLabels: menuSettings.valueLabelsFor(settingKey),
            baseUrl: menuSettings.baseUrlFor(node),
            trailingSlash: menuSettings.trailingSlashFor(node),
            error: issues.overrides[overrideKey] ?? null,
            warnings,
            readOnly
        }).toVm();
    }

    private overridableSetting(node: EditorNode, overrideKey: string): OverridableSetting | null {
        const settings = this.nodeType(node.type)?.overridableSettings ?? [];
        return settings.find(setting => setting.overrideKey === overrideKey) ?? null;
    }

    /** The selected node's type has overridable settings. */
    private needsSettingsContext(): boolean {
        const node = this.selectedNode();
        const settings = node ? (this.nodeType(node.type)?.overridableSettings ?? []) : [];
        return settings.length > 0;
    }

    private static placement(
        node: EditorNode,
        nodeType: EditorNodeType | null
    ): NodePlacementVm | null {
        if (!nodeType?.expands) {
            return null;
        }
        return {
            label: nodeType.config?.placementLabel ?? PLACEMENT_LABEL,
            value: node.expandPlacement === "inline" ? "inline" : "children"
        };
    }

    private selectedTypeKey(): SelectedTypeKey {
        const node = this.selectedNode();
        return { nodeId: node?.id ?? null, type: node?.type ?? null };
    }

    private dropTargetTitle(key: SelectedTypeKey, previous: SelectedTypeKey): void {
        if (key.nodeId !== null && key.nodeId === previous.nodeId && key.type !== previous.type) {
            this.targetTitles.delete(key.nodeId);
        }
    }

    private formKey(): FormKey {
        const host = this.host;
        const node = this.selectedNode();
        if (!host || !node) {
            return {
                nodeId: null,
                extensions: null,
                readOnly: false,
                known: false,
                nodeFields: null,
                lock: false
            };
        }
        return {
            nodeId: node.id,
            extensions: node.extensions,
            readOnly: host.vm.readOnly || host.vm.saving,
            known: this.nodeType(node.type) !== null,
            nodeFields: host.vm.nodeFields,
            lock: this.copy(host, node)?.lockNonTranslatable ?? false
        };
    }

    /** The copy parts of the form; null unless the copy editor is active. */
    private copy(host: EditorHost, node: EditorNode): NodeCopyVm | null {
        const { copyEditor } = host;
        if (!copyEditor.vm.active) {
            return null;
        }
        return NodeCopy.from({
            node,
            editable: copyEditor.vm.editable,
            readOnlyReason: copyEditor.vm.readOnlyReason,
            originalTitles: copyEditor.vm.originalTitles,
            sourceLanguageLabel: copyEditor.vm.sourceLanguageLabel,
            languageLabel: host.languageLabel(host.vm.language),
            typeLabel: type => this.typeLabel(type),
            issues: host.nodeBuildIssues(node.id),
            pickText: this.nodeType(node.type)?.config?.pickText ?? null
        }).toVm();
    }

    private issuesKey(): IssuesKey {
        return { form: this.form, extensions: this.vm.issues.extensions };
    }

    private selectedNode(): EditorNode | null {
        const host = this.host;
        const id = host?.vm.selectedId ?? null;
        if (!host || id === null) {
            return null;
        }
        return EditorTree.findNode(host.vm.tree, id);
    }

    private kind(nodeType: EditorNodeType | null): NodeFormKind {
        if (!nodeType) {
            return "unknown";
        }
        if (this.host?.vm.readOnly || this.host?.vm.saving) {
            return "readOnly";
        }
        return nodeType.config ? "editable" : "noForm";
    }

    private nodeType(type: string): EditorNodeType | null {
        return this.host?.vm.nodeTypes.find(item => item.type === type) ?? null;
    }

    private typeLabel(type: string): string {
        return this.nodeType(type)?.label ?? type;
    }

    private typeOptions(): NodeTypeOption[] {
        const nodeTypes = this.host?.vm.nodeTypes ?? [];
        return EditorNodeTypeGroups.of(nodeTypes).flatMap(group =>
            group.types.map(nodeType => ({
                value: nodeType.type,
                label: nodeType.label,
                group: group.label
            }))
        );
    }

    private static copyNoteText(sourceLanguageLabel: string): string {
        return `From ${sourceLanguageLabel}. The next sync replaces these fields with the original's.`;
    }

    private static sameSelectedTypeKey(a: SelectedTypeKey, b: SelectedTypeKey): boolean {
        return a.nodeId === b.nodeId && a.type === b.type;
    }

    private static sameFormKey(a: FormKey, b: FormKey): boolean {
        return (
            a.nodeId === b.nodeId &&
            a.extensions === b.extensions &&
            a.readOnly === b.readOnly &&
            a.known === b.known &&
            a.nodeFields === b.nodeFields &&
            a.lock === b.lock
        );
    }

    private static sameIssuesKey(a: IssuesKey, b: IssuesKey): boolean {
        return a.form === b.form && a.extensions === b.extensions;
    }
}

export const NodeFormPresenter = Abstraction.createImplementation({
    implementation: NodeFormPresenterImpl,
    dependencies: [FormModelFactory]
});
