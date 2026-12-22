import type React from "react";
import { createAbstraction } from "@webiny/feature/admin";
import type { IFormModel } from "@webiny/app-admin/features/formModel/index.js";
import type { NodeTargetInput } from "~/admin/domain/menuTree/NodeTarget.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { EditorHost } from "~/admin/presentation/MenuEditor/EditorHost.js";
import type { SettingInputProps } from "~/admin/config/SettingInputProps.js";
import type { NodeValidationIssues } from "~/admin/presentation/MenuEditor/ValidationIssues.js";
import type { NodeCopyVm } from "./NodeCopyVm.js";
import type { NodeOverridesVm } from "./NodeOverridesVm.js";

export interface NodeTypeOption {
    value: string;
    label: string;
    group: string;
}

/**
 * `unknown`: the server does not list the type; `readOnly`: the editor is read-only or
 * saving; `noForm`: the server lists the type, the admin has no registration; `editable`: anything else.
 */
export type NodeFormKind = "editable" | "noForm" | "unknown" | "readOnly";

/** Where an expanding node's items go: under it ("children") or in its place ("inline"). */
export type NodePlacement = "children" | "inline";

export interface NodePlacementVm {
    label: string;
    value: NodePlacement;
}

export interface QueryInvalidVm {
    /**
     * True: the preview or the unchanged published build confirms it. False: the last build skipped
     * the node but nothing confirms it now; the alert offers to load the preview.
     */
    confirmed: boolean;
    /** The form header Tag. */
    tag: string;
    alertTitle: string;
    /** What the skipped node does to the live menu, by placement. */
    alertText: string;
}

export interface NodeFormVm {
    /** The selected node; null without a selection. */
    node: EditorNode | null;
    kind: NodeFormKind;
    typeLabel: string;
    /** The header Tag: "Updates by itself" for a type that expands, else the type label. */
    headerTag: string;
    /** The header's "Add child": not on a type that expands, whose children are generated. */
    showAddChild: boolean;
    /** The registration's icon; null without one (the view shows the generic icon). */
    typeIcon: React.ReactElement | null;
    /** Ancestor titles joined with " › ". */
    breadcrumb: string;
    /** Every server type, grouped; the unknown type is not listed. */
    typeOptions: NodeTypeOption[];
    typeChangeRefusal: string | null;
    titleRequired: boolean;
    showOpenIn: boolean;
    /**
     * The save issues; outside the preview's not ready state, the selected node's preview field
     * errors under them in `title` and `data` (save issues win per key).
     */
    issues: NodeValidationIssues;
    /** The keys with an issue and the data keys the form reports as unfinished. */
    issueKeys: string[];
    /** Null unless the latest build skipped the node and its query is still invalid. */
    queryInvalid: QueryInvalidVm | null;
    /** Null when there are no custom fields or the type is unknown. */
    customFieldsForm: IFormModel | null;
    customFieldsCount: number;
    /** Null unless the type expands. */
    placement: NodePlacementVm | null;
    titleTag: string | null;
    /** The form's last target title for a type with `titleFallbackTag`; else "". */
    titlePlaceholder: string;
    /** The registration's `titleDescription(node)`; in a copy the was-text replaces it. */
    titleDescription: string | undefined;
    copyNote: string | null;
    /** The copy parts of the form; null unless the open menu is an active copy. */
    copy: NodeCopyVm | null;
    /** The walk over the flagged nodes in any menu; "" outside review mode or without flags. */
    flaggedText: string;
    /** URL overrides; null when the type lists no `overridableSettings` or is unknown. */
    overrides: NodeOverridesVm | null;
}

export interface INodeFormPresenter {
    vm: NodeFormVm;
    attach(host: EditorHost): void;
    /** Through `host.changeNodeType`; a refusal lands in `typeChangeRefusal`. */
    setType(type: string): void;
    setTitle(title: string): void;
    /** `data` and the target's title in one change; without a title the stored one goes. */
    setData(data: Record<string, unknown>, targetTitle?: string | null): void;
    /** `"children"` is stored as absent; only for an expanding type. */
    setExpandPlacement(value: NodePlacement): void;
    /**
     * The data form's target title (not stored), kept per node for the type and data it was read
     * for: `readFor`, or else the node's current ones.
     */
    setTargetTitle(nodeId: string, title: string | null, readFor?: NodeTargetInput): void;
    /** The title a form reported for the node's current type and data; "" without one. */
    loadedTitle(node: EditorNode): string;
    /** On: `openIn: "blank"`; off: `openIn` removed. */
    setOpenInNewTab(on: boolean): void;
    /** Off: `hidden: true`; on: `hidden` removed. */
    setVisible(visible: boolean): void;
    /**
     * Writes `overrides` through `host.updateNode`; `undefined` removes the key, an emptied map
     * removes `overrides`.
     */
    setOverride(overrideKey: string, value: unknown): void;
    /** "Override on this node": the inherited value, else the registration's empty value. */
    setOwnOverride(overrideKey: string): void;
    inputFor(overrideKey: string): React.ComponentType<SettingInputProps>;
    contextFor(overrideKey: string): Record<string, unknown> | null;
    /** Drops the form and the refusal (called by the editor load). */
    reset(): void;
    dispose(): void;
}

export const NodeFormPresenter = createAbstraction<INodeFormPresenter>(
    "NavigationMenus/NodeFormPresenter"
);

export namespace NodeFormPresenter {
    export type Interface = INodeFormPresenter;
    export type ViewModel = NodeFormVm;
}
