import { makeAutoObservable } from "mobx";
import { computed } from "mobx";
import { observableRef } from "mobx";
import { runInAction } from "mobx";
import type { ListNodePreview } from "~/admin/domain/ListNodePreview.js";
import type { ListNodeQueryError } from "~/admin/domain/ListNodePreview.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { GeneratedRows } from "~/admin/domain/menuTree/EditorTreeRows.js";
import { PreviewListNodesUseCase } from "~/admin/features/PreviewListNodes/abstractions/index.js";
import { ListPreviewInput } from "~/admin/presentation/MenuEditor/ListPreviewInput.js";
import { GeneratedRowsPresenter as Abstraction } from "./abstractions.js";
import { PREVIEW_ROWS } from "./abstractions.js";
import type { GeneratedRowsLoadInput } from "./abstractions.js";
import type { GeneratedRowsVm } from "./abstractions.js";

/** The preview of one sent list node. */
interface GeneratedEntry {
    nodeId: string;
    /** The node as sent: `previewFor` reuses the preview only for the same input. */
    sent: EditorNode;
    preview: ListNodePreview;
    /** ISO time the answer arrived. */
    readAt: string;
}

class GeneratedRowsPresenterImpl implements Abstraction.Interface {
    private entries: GeneratedEntry[] = [];
    /** List node ids whose "Show all (n)" was used. */
    private shownAll: string[] = [];
    private loadingIds: string[] = [];
    private failedIds: string[] = [];
    /** List node id to the generated count of its last read; a collapse keeps it. */
    private lastCounts: Record<string, number> = {};
    /** Each `load` takes the next number. */
    private sequence = 0;
    /** List node id to the number of its running load; a result applies only with it. */
    private tokens = new Map<string, number>();
    /** Each `adopt` takes the next number; a load keeps a node adopted after it started. */
    private adoptions = 0;
    /** List node id to the `adoptions` number of its last adopt. */
    private adoptedAt = new Map<string, number>();

    constructor(private readonly previewListNodes: PreviewListNodesUseCase.Interface) {
        makeAutoObservable<
            GeneratedRowsPresenterImpl,
            | "entries"
            | "shownAll"
            | "loadingIds"
            | "failedIds"
            | "lastCounts"
            | "sequence"
            | "tokens"
            | "adoptions"
            | "adoptedAt"
            | "previewListNodes"
        >(this, {
            vm: computed,
            entries: observableRef,
            shownAll: observableRef,
            loadingIds: observableRef,
            failedIds: observableRef,
            lastCounts: observableRef,
            sequence: false,
            tokens: false,
            adoptions: false,
            adoptedAt: false,
            previewListNodes: false
        });
    }

    get vm(): GeneratedRowsVm {
        const rows: Record<string, GeneratedRows> = {};
        const queryErrors: Record<string, ListNodeQueryError> = {};
        const readAt: Record<string, string> = {};
        for (const entry of this.entries) {
            const { nodes, queryError } = entry.preview;
            const all = this.shownAll.includes(entry.nodeId);
            const shown = all ? nodes : nodes.slice(0, PREVIEW_ROWS);
            rows[entry.nodeId] = {
                rows: shown.map(node => ({ key: node.key, title: node.title, url: node.url })),
                showAllCount: shown.length < nodes.length ? nodes.length : null
            };
            if (queryError) {
                queryErrors[entry.nodeId] = queryError;
            }
            readAt[entry.nodeId] = entry.readAt;
        }
        return {
            rows,
            queryErrors,
            readAt,
            loadingIds: this.loadingIds,
            failedIds: this.failedIds,
            lastCounts: this.lastCounts
        };
    }

    async load(input: GeneratedRowsLoadInput): Promise<void> {
        const { nodes } = input;
        if (!input.enabled || nodes.length === 0) {
            return;
        }
        const ids = nodes.map(node => node.id);
        this.sequence += 1;
        const token = this.sequence;
        for (const id of ids) {
            this.tokens.set(id, token);
        }
        const startedAt = this.adoptions;
        this.loadingIds = [...this.loadingIds.filter(id => !ids.includes(id)), ...ids];
        this.failedIds = this.failedIds.filter(id => !ids.includes(id));
        const result = await this.previewListNodes.execute(input.menuId, nodes);
        // A node dropped, reset or loaded again meanwhile ignores its part of the answer.
        const current = nodes.filter(node => this.tokens.get(node.id) === token);
        if (current.length === 0) {
            return;
        }
        const previews = result.isFail() ? [] : result.value;
        runInAction(() => {
            const currentIds = current.map(node => node.id);
            const failed: string[] = [];
            this.loadingIds = this.loadingIds.filter(id => !currentIds.includes(id));
            for (const node of current) {
                this.tokens.delete(node.id);
                // A selection preview adopted after the load started is newer: it stays.
                if ((this.adoptedAt.get(node.id) ?? 0) > startedAt) {
                    continue;
                }
                const preview = previews.find(item => item.nodeId === node.id);
                if (!preview) {
                    this.removeEntry(node.id);
                    // A failed read leaves no known count.
                    this.clearCounts([node.id]);
                    failed.push(node.id);
                    continue;
                }
                this.putEntry(node, preview);
            }
            if (failed.length > 0) {
                this.failedIds = [...this.failedIds, ...failed];
            }
        });
    }

    drop(nodeId: string): void {
        this.tokens.delete(nodeId);
        this.adoptedAt.delete(nodeId);
        this.removeEntry(nodeId);
        this.shownAll = GeneratedRowsPresenterImpl.without(this.shownAll, nodeId);
        this.loadingIds = GeneratedRowsPresenterImpl.without(this.loadingIds, nodeId);
        this.failedIds = GeneratedRowsPresenterImpl.without(this.failedIds, nodeId);
    }

    clearCounts(nodeIds: string[]): void {
        const known = nodeIds.filter(id => Object.hasOwn(this.lastCounts, id));
        if (known.length === 0) {
            return;
        }
        const lastCounts = { ...this.lastCounts };
        for (const id of known) {
            delete lastCounts[id];
        }
        this.lastCounts = lastCounts;
    }

    showAll(listNodeId: string): void {
        if (!this.shownAll.includes(listNodeId)) {
            this.shownAll = [...this.shownAll, listNodeId];
        }
    }

    adopt(node: EditorNode, preview: ListNodePreview): void {
        this.adoptions += 1;
        this.adoptedAt.set(node.id, this.adoptions);
        this.failedIds = GeneratedRowsPresenterImpl.without(this.failedIds, node.id);
        this.putEntry(node, preview);
    }

    previewFor(node: EditorNode): ListNodePreview | null {
        const entry = this.entries.find(item => item.nodeId === node.id);
        return entry && ListPreviewInput.same(entry.sent, node) ? entry.preview : null;
    }

    reset(): void {
        this.tokens.clear();
        this.adoptedAt.clear();
        this.entries = [];
        this.shownAll = [];
        this.loadingIds = [];
        this.failedIds = [];
        this.lastCounts = {};
    }

    /**
     * Stores or replaces the node's entry, read now, and its count: every returned row, which is
     * `showAllCount ?? rows.length` whether or not "Show all" was used.
     */
    private putEntry(node: EditorNode, preview: ListNodePreview): void {
        this.lastCounts = { ...this.lastCounts, [node.id]: preview.nodes.length };
        const entry: GeneratedEntry = {
            nodeId: node.id,
            sent: node,
            preview,
            readAt: new Date().toISOString()
        };
        const index = this.entries.findIndex(item => item.nodeId === node.id);
        if (index === -1) {
            this.entries = [...this.entries, entry];
            return;
        }
        this.entries = this.entries.map((item, at) => (at === index ? entry : item));
    }

    private removeEntry(nodeId: string): void {
        if (this.entries.some(entry => entry.nodeId === nodeId)) {
            this.entries = this.entries.filter(entry => entry.nodeId !== nodeId);
        }
    }

    /** The ids without the given one; the same array when it is absent. */
    private static without(ids: string[], id: string): string[] {
        return ids.includes(id) ? ids.filter(item => item !== id) : ids;
    }
}

export const GeneratedRowsPresenter = Abstraction.createImplementation({
    implementation: GeneratedRowsPresenterImpl,
    dependencies: [PreviewListNodesUseCase]
});
