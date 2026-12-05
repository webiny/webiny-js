import { makeAutoObservable, computed, observableRef, reaction } from "mobx";
import type { IReactionDisposer } from "mobx";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/index.js";
import type { IFormModel } from "@webiny/app-admin/features/formModel/index.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import { findNode, nodePath } from "~/admin/domain/menuTree/treeQueries.js";
import type { NodeFieldsData } from "~/admin/domain/NodeFieldDefinition.js";
import type { EditorNodeType } from "../abstractions.js";
import type { EditorHost } from "../EditorHost.js";
import type { NodeValidationIssues } from "../mapValidationIssues.js";
import { groupNodeTypes } from "../nodeTypeGroups.js";
import { NodeFormPresenter as Abstraction } from "./abstractions.js";
import type {
    INodeFormPresenter,
    NodeFormKind,
    NodeFormVm,
    NodeTypeOption
} from "./abstractions.js";
import { buildNodeFieldsForm } from "./buildNodeFieldsForm.js";
import { writeExtensionValue } from "./nodeFieldValues.js";

const PATH_SEPARATOR = " › ";
const NO_ISSUES: NodeValidationIssues = { title: null, data: {}, extensions: {}, other: [] };

/** What the custom fields form is built from; a change of any of them builds it again. */
interface FormKey {
    nodeId: string | null;
    extensions: Record<string, unknown> | null;
    readOnly: boolean;
    known: boolean;
    nodeFields: NodeFieldsData | null;
}

/** The custom field issues of the current form. */
interface IssuesKey {
    form: IFormModel | null;
    extensions: Record<string, string>;
}

const sameFormKey = (a: FormKey, b: FormKey): boolean =>
    a.nodeId === b.nodeId &&
    a.extensions === b.extensions &&
    a.readOnly === b.readOnly &&
    a.known === b.known &&
    a.nodeFields === b.nodeFields;

const sameIssuesKey = (a: IssuesKey, b: IssuesKey): boolean =>
    a.form === b.form && a.extensions === b.extensions;

class NodeFormPresenterImpl implements INodeFormPresenter {
    private host: EditorHost | null = null;
    private form: IFormModel | null = null;
    private typeChangeRefusal: string | null = null;
    /** The extensions this form wrote last: the tree change they cause keeps the form. */
    private lastWritten: Record<string, unknown> | null = null;
    /** `setErrors` put custom field issues on the current form. */
    private errorsShown = false;
    private disposers: IReactionDisposer[] = [];

    constructor(private readonly formModelFactory: FormModelFactory.Interface) {
        makeAutoObservable<
            NodeFormPresenterImpl,
            | "host"
            | "form"
            | "typeChangeRefusal"
            | "lastWritten"
            | "errorsShown"
            | "disposers"
            | "formModelFactory"
        >(this, {
            vm: computed,
            host: observableRef,
            form: observableRef,
            typeChangeRefusal: true,
            lastWritten: false,
            errorsShown: false,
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
                typeIcon: null,
                breadcrumb: "",
                typeOptions,
                typeChangeRefusal: null,
                titleRequired: false,
                showOpenIn: false,
                issues: NO_ISSUES,
                customFieldsForm: null,
                customFieldsCount: 0
            };
        }
        const nodeType = this.nodeType(node.type);
        const config = nodeType?.config ?? null;
        const breadcrumb = nodePath(host.vm.tree, node.id)
            .map(ancestor => ancestor.title || this.typeLabel(ancestor.type))
            .join(PATH_SEPARATOR);
        return {
            node,
            kind: this.kind(nodeType),
            typeLabel: this.typeLabel(node.type),
            typeIcon: config?.icon ?? null,
            breadcrumb,
            typeOptions,
            typeChangeRefusal: this.typeChangeRefusal,
            // Decision 4: required by default with a registration, not without one.
            titleRequired: config ? (config.titleRequired?.(node) ?? true) : false,
            showOpenIn: !(config?.linkless ?? false),
            issues: Object.hasOwn(host.vm.nodeIssues, node.id)
                ? host.vm.nodeIssues[node.id]
                : NO_ISSUES,
            customFieldsForm: this.form,
            customFieldsCount: host.vm.nodeFields.fields.length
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

    setData(data: Record<string, unknown>): void {
        if (this.vm.kind !== "editable") {
            return;
        }
        this.patch(id => this.host?.updateNode(id, { data }));
    }

    setOpenInNewTab(on: boolean): void {
        this.patch(id => this.host?.updateNode(id, { openIn: on ? "blank" : undefined }));
    }

    setVisible(visible: boolean): void {
        this.patch(id => this.host?.updateNode(id, { hidden: visible ? undefined : true }));
    }

    reset(): void {
        this.form = null;
        this.typeChangeRefusal = null;
        this.lastWritten = null;
        this.errorsShown = false;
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
                { equals: sameFormKey, fireImmediately: true }
            ),
            reaction(
                () => this.issuesKey(),
                key => this.showIssues(key),
                { equals: sameIssuesKey, fireImmediately: true }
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
        this.form = this.formModelFactory.create(
            buildNodeFieldsForm(nodeFields, key.extensions ?? {}, key.readOnly, (fieldId, value) =>
                this.writeField(nodeId, fieldId, value)
            )
        );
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
        const node = findNode(host.vm.tree, nodeId);
        if (!definition || !node) {
            return;
        }
        const extensions = writeExtensionValue(definition, value, node.extensions);
        this.lastWritten = extensions;
        host.updateNode(nodeId, { extensions });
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
                nodeFields: null
            };
        }
        return {
            nodeId: node.id,
            extensions: node.extensions,
            readOnly: host.vm.readOnly || host.vm.saving,
            known: this.nodeType(node.type) !== null,
            nodeFields: host.vm.nodeFields
        };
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
        return findNode(host.vm.tree, id);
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
        return groupNodeTypes(nodeTypes).flatMap(group =>
            group.types.map(nodeType => ({
                value: nodeType.type,
                label: nodeType.label,
                group: group.label
            }))
        );
    }
}

export const NodeFormPresenter = Abstraction.createImplementation({
    implementation: NodeFormPresenterImpl,
    dependencies: [FormModelFactory]
});
