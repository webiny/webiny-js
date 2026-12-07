import { makeAutoObservable, observableRef } from "mobx";
import type { IFormVM } from "../abstractions.js";
import { buildLayoutTree, type ILayoutTreeNode } from "./buildLayoutTree.js";
import { filterLayoutTree } from "./filterLayoutTree.js";
import {
    LayoutTreePresenter as Abstraction,
    type ILayoutTreeItemViewModel,
    type ILayoutTreeLabelMatch,
    type ILayoutTreePresenter,
    type ILayoutTreeViewModel
} from "./abstractions.js";

class LayoutTreePresenterImpl implements ILayoutTreePresenter {
    private form: IFormVM | null = null;
    private query = "";
    private collapsed = new Set<string>();
    private selectedId: string | null = null;

    constructor() {
        // The form view model is a plain object; keep the reference instead of a deep copy.
        makeAutoObservable<LayoutTreePresenterImpl, "form">(this, { form: observableRef });
    }

    get vm(): ILayoutTreeViewModel {
        const needle = this.query.trim().toLowerCase();
        const nodes = filterLayoutTree(this.nodes, needle);

        let emptyMessage: string | null = null;
        if (needle && nodes.length === 0) {
            emptyMessage = `No fields match "${this.query.trim()}".`;
        }

        return {
            query: this.query,
            items: nodes.map(node => this.toItem(node, needle)),
            emptyMessage
        };
    }

    setForm(form: IFormVM | null) {
        this.form = form;
    }

    setQuery(query: string) {
        this.query = query;
    }

    toggle(id: string) {
        const collapsed = new Set(this.collapsed);
        if (collapsed.has(id)) {
            collapsed.delete(id);
        } else {
            collapsed.add(id);
        }
        this.collapsed = collapsed;
    }

    select(id: string) {
        const node = findNode(this.nodes, id);
        if (!node || !this.form) {
            return;
        }
        this.selectedId = id;
        node.activateTab?.();
        if (node.focusPath) {
            this.form.focusField(node.focusPath);
        }
    }

    dispose() {
        this.form = null;
        this.query = "";
        this.collapsed = new Set();
        this.selectedId = null;
    }

    private get nodes(): ILayoutTreeNode[] {
        return this.form ? buildLayoutTree(this.form) : [];
    }

    private toItem(node: ILayoutTreeNode, needle: string): ILayoutTreeItemViewModel {
        const hasChildren = node.children.length > 0;
        const searching = needle !== "";
        const open = hasChildren && (searching || !this.collapsed.has(node.id));

        return {
            id: node.id,
            kind: node.kind,
            label: node.label,
            match: findMatch(node.label, needle),
            fieldType: node.fieldType,
            isTemplated: node.isTemplated,
            error: node.error,
            hasErrors: node.hasErrors,
            hasChildren,
            open,
            canToggle: hasChildren && !searching,
            selected: node.id === this.selectedId,
            children: open ? node.children.map(child => this.toItem(child, needle)) : []
        };
    }
}

const findMatch = (label: string, needle: string): ILayoutTreeLabelMatch | null => {
    const start = needle ? label.toLowerCase().indexOf(needle) : -1;
    if (start === -1) {
        return null;
    }
    return { start, end: start + needle.length };
};

const findNode = (nodes: ILayoutTreeNode[], id: string): ILayoutTreeNode | null => {
    for (const node of nodes) {
        if (node.id === id) {
            return node;
        }
        const child = findNode(node.children, id);
        if (child) {
            return child;
        }
    }
    return null;
};

export const LayoutTreePresenter = Abstraction.createImplementation({
    implementation: LayoutTreePresenterImpl,
    dependencies: []
});
