import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import type { IFormVM } from "../abstractions.js";
import { LayoutTree } from "./LayoutTree.js";
import type { ILayoutTreeNode } from "./LayoutTree.js";
import type { LayoutTreeChanges } from "./LayoutTree.js";
import { LayoutTreePresenter as Abstraction } from "./abstractions.js";

class LayoutTreePresenterImpl implements Abstraction.Interface {
    private form: IFormVM | null = null;
    private query = "";
    private collapsed = new Set<string>();
    private selectedId: string | null = null;
    private changes: LayoutTreeChanges | null = null;
    private changedOnly = false;

    constructor() {
        // The form view model and the changes are kept by reference instead of a deep copy.
        makeAutoObservable<LayoutTreePresenterImpl, "form" | "changes">(this, {
            form: observableRef,
            changes: observableRef
        });
    }

    get vm(): Abstraction.ViewModel {
        const needle = this.query.trim().toLowerCase();
        const hasChanges = !!this.changes && this.changes.size > 0;
        const changedOnly = this.changedOnly && hasChanges;
        let tree = this.tree.filter(needle);
        if (changedOnly) {
            tree = tree.onlyChanged();
        }
        const changeCount = tree.nodes.reduce((count, node) => {
            return count + (node.change ? 1 : 0) + (node.changeCount ?? 0);
        }, 0);

        let emptyMessage: string | null = null;
        if (needle && tree.nodes.length === 0) {
            emptyMessage = `No fields match "${this.query.trim()}".`;
        }

        return {
            query: this.query,
            items: tree.nodes.map(node => this.toItem(node, needle)),
            emptyMessage,
            hasChanges,
            changeCount,
            changedOnly
        };
    }

    setForm(form: IFormVM | null) {
        this.form = form;
    }

    setChanges(changes: LayoutTreeChanges | null) {
        this.changes = changes;
    }

    setChangedOnly(changedOnly: boolean) {
        this.changedOnly = changedOnly;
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
        const node = this.tree.find(id);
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

    private get tree(): LayoutTree {
        if (!this.form) {
            return new LayoutTree([]);
        }
        return LayoutTree.fromForm(this.form, this.changes);
    }

    private toItem(node: ILayoutTreeNode, needle: string): Abstraction.ItemViewModel {
        const hasChildren = node.children.length > 0;
        const searching = needle !== "";
        const open = hasChildren && (searching || !this.collapsed.has(node.id));

        let children: Abstraction.ItemViewModel[] = [];
        if (open) {
            children = node.children.map(child => this.toItem(child, needle));
        }

        return {
            id: node.id,
            kind: node.kind,
            label: node.label,
            match: LayoutTree.findLabelMatch(node.label, needle),
            fieldType: node.fieldType,
            isTemplated: node.isTemplated,
            error: node.error,
            hasErrors: node.hasErrors,
            change: node.change,
            hasChanges: !!node.hasChanges,
            changeCount: node.changeCount ?? 0,
            hasChildren,
            open,
            canToggle: hasChildren && !searching,
            selected: node.id === this.selectedId,
            children
        };
    }
}

export const LayoutTreePresenter = Abstraction.createImplementation({
    implementation: LayoutTreePresenterImpl,
    dependencies: []
});
