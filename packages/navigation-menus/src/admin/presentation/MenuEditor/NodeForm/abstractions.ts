import type React from "react";
import { createAbstraction } from "@webiny/feature/admin";
import type { IFormModel } from "@webiny/app-admin/features/formModel/index.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { EditorHost } from "../EditorHost.js";
import type { SettingInputProps } from "~/admin/config/SettingInputProps.js";
import type { NodeValidationIssues } from "../mapValidationIssues.js";
import type { NodeCopyVm } from "./NodeCopyVm.js";
import type { NodeOverridesVm } from "./NodeOverridesVm.js";

/** A "Node type" option; `group` is the group label (Decision 20). */
export interface NodeTypeOption {
    value: string;
    label: string;
    group: string;
}

/**
 * `unknown`: the server does not list the type (Decision 8); `readOnly`: the editor is read-only or
 * saving (Decision 17); `noForm`: the server lists the type, the admin has no registration
 * (Decision 4); `editable`: anything else.
 */
export type NodeFormKind = "editable" | "noForm" | "unknown" | "readOnly";

/** Where an expanding node's items go: under it ("children") or in its place ("inline"). */
export type NodePlacement = "children" | "inline";

/** The placement control of an expanding type (Decision 4). */
export interface NodePlacementVm {
    label: string;
    value: NodePlacement;
}

/** The invalid query state of a list node's form (Decision 10). */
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
    /** The header Tag: "Updates by itself" for a type that expands (`NodeList` artboard), else the type label. */
    headerTag: string;
    /** The header's "Add child": not on a type that expands, whose children are generated. */
    showAddChild: boolean;
    /** The registration's icon; null without one (the view shows the generic icon). */
    typeIcon: React.ReactElement | null;
    /** Ancestor titles joined with " › ". */
    breadcrumb: string;
    /** Every server type, grouped (Decision 20); the unknown type is not listed. */
    typeOptions: NodeTypeOption[];
    /** Why the last type change was refused (Decision 23). */
    typeChangeRefusal: string | null;
    titleRequired: boolean;
    showOpenIn: boolean;
    /**
     * The save issues; outside the preview's not ready state, the selected node's preview field
     * errors under them in `title` and `data` (save issues win per key; Decision 9, check N4).
     */
    issues: NodeValidationIssues;
    /** The `data[key]` keys with an issue, and "title" when the Title has one (answer 137). */
    issueKeys: string[];
    /** Null unless the latest build skipped the node and its query is still invalid. */
    queryInvalid: QueryInvalidVm | null;
    /** Null when there are no custom fields or the type is unknown. */
    customFieldsForm: IFormModel | null;
    customFieldsCount: number;
    /** Null unless the type expands. */
    placement: NodePlacementVm | null;
    /** The registration's `titleFallbackTag` while the title is empty (Decision 5). */
    titleTag: string | null;
    /** The form's last target title for a type with `titleFallbackTag`; else "". */
    titlePlaceholder: string;
    /** The registration's `titleDescription(node)`; in a copy the was-text replaces it. */
    titleDescription: string | undefined;
    /** For a node from the original in a copy (Decision 19). */
    copyNote: string | null;
    /** The copy parts of the form; null unless the open menu is an active copy. */
    copy: NodeCopyVm | null;
    /** The walk over the flagged nodes in any menu (A93); "" outside review mode or without flags. */
    flaggedText: string;
    /** URL overrides; null when the type lists no `overridableSettings` or is unknown. */
    overrides: NodeOverridesVm | null;
}

export interface INodeFormPresenter {
    vm: NodeFormVm;
    /** Called by the editor presenter's constructor; follows the host's selection (Decision 22). */
    attach(host: EditorHost): void;
    /** Through `host.changeNodeType`; a refusal lands in `typeChangeRefusal`. */
    setType(type: string): void;
    setTitle(title: string): void;
    setData(data: Record<string, unknown>): void;
    /** `"children"` is stored as absent; only for an expanding type. */
    setExpandPlacement(value: NodePlacement): void;
    /** The data form's picked target title (not stored); kept per node, dropped on a type change. */
    setTargetTitle(nodeId: string, title: string | null): void;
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
