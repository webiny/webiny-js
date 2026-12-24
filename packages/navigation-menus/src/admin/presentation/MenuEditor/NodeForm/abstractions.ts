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

export type NodeFormKind = "editable" | "noForm" | "unknown" | "readOnly";

export type NodePlacement = "children" | "inline";

export interface NodePlacementVm {
    label: string;
    value: NodePlacement;
}

export interface QueryInvalidVm {
    confirmed: boolean;
    tag: string;
    alertTitle: string;
    alertText: string;
}

export interface NodeFormVm {
    node: EditorNode | null;
    kind: NodeFormKind;
    typeLabel: string;
    headerTag: string;
    showAddChild: boolean;
    typeIcon: React.ReactElement | null;
    breadcrumb: string;
    typeOptions: NodeTypeOption[];
    typeChangeRefusal: string | null;
    titleRequired: boolean;
    showOpenIn: boolean;
    issues: NodeValidationIssues;
    issueKeys: string[];
    queryInvalid: QueryInvalidVm | null;
    customFieldsForm: IFormModel | null;
    customFieldsCount: number;
    placement: NodePlacementVm | null;
    titleTag: string | null;
    titlePlaceholder: string;
    titleDescription: string | undefined;
    copyNote: string | null;
    copy: NodeCopyVm | null;
    flaggedText: string;
    overrides: NodeOverridesVm | null;
}

export interface INodeFormPresenter {
    vm: NodeFormVm;
    attach(host: EditorHost): void;
    setType(type: string): void;
    setTitle(title: string): void;
    setData(data: Record<string, unknown>, targetTitle?: string | null): void;
    setExpandPlacement(value: NodePlacement): void;
    setTargetTitle(nodeId: string, title: string | null, readFor?: NodeTargetInput): void;
    loadedTitle(node: EditorNode): string;
    setOpenInNewTab(on: boolean): void;
    setVisible(visible: boolean): void;
    setOverride(overrideKey: string, value: unknown): void;
    setOwnOverride(overrideKey: string): void;
    inputFor(overrideKey: string): React.ComponentType<SettingInputProps>;
    contextFor(overrideKey: string): Record<string, unknown> | null;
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
