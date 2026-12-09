import { makeAutoObservable, computed, observableRef, runInAction } from "mobx";
import type { ListNodePreview, ListNodeQueryError } from "~/admin/domain/ListNodePreview.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { GeneratedRows } from "~/admin/domain/menuTree/toTreeNodes.js";
import { PreviewListNodesUseCase } from "~/admin/features/PreviewListNodes/abstractions.js";
import { sameListPreviewInput } from "../sameListPreviewInput.js";
import { GeneratedRowsPresenter as Abstraction, PREVIEW_ROWS } from "./abstractions.js";
import type {
    GeneratedRowsLoadInput,
    GeneratedRowsVm,
    IGeneratedRowsPresenter
} from "./abstractions.js";

/** The preview of one sent list node with the placement it had when sent. */
interface GeneratedEntry {
    nodeId: string;
    /** The node as sent: `previewFor` reuses the preview only for the same input. */
    sent: EditorNode;
    placement: GeneratedRows["placement"];
    preview: ListNodePreview;
    /** ISO time the answer arrived. */
    readAt: string;
}

/** The ids without the given one; the same array when it is absent. */
const without = (ids: string[], id: string): string[] =>
    ids.includes(id) ? ids.filter(item => item !== id) : ids;

class GeneratedRowsPresenterImpl implements IGeneratedRowsPresenter {
    private entries: GeneratedEntry[] = [];
    /** List node ids whose "Show all (n)" was used. */
    private shownAll: string[] = [];
    private loadingIds: string[] = [];
    private failedIds: string[] = [];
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
                placement: entry.placement,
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
            failedIds: this.failedIds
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
        this.shownAll = without(this.shownAll, nodeId);
        this.loadingIds = without(this.loadingIds, nodeId);
        this.failedIds = without(this.failedIds, nodeId);
    }

    showAll(listNodeId: string): void {
        if (!this.shownAll.includes(listNodeId)) {
            this.shownAll = [...this.shownAll, listNodeId];
        }
    }

    adopt(node: EditorNode, preview: ListNodePreview): void {
        this.adoptions += 1;
        this.adoptedAt.set(node.id, this.adoptions);
        this.failedIds = without(this.failedIds, node.id);
        this.putEntry(node, preview);
    }

    previewOf(nodeId: string): ListNodePreview | null {
        return this.entries.find(entry => entry.nodeId === nodeId)?.preview ?? null;
    }

    previewFor(node: EditorNode): ListNodePreview | null {
        const entry = this.entries.find(item => item.nodeId === node.id);
        return entry && sameListPreviewInput(entry.sent, node) ? entry.preview : null;
    }

    reset(): void {
        this.tokens.clear();
        this.adoptedAt.clear();
        this.entries = [];
        this.shownAll = [];
        this.loadingIds = [];
        this.failedIds = [];
    }

    /** Stores or replaces the node's entry, read now. */
    private putEntry(node: EditorNode, preview: ListNodePreview): void {
        const entry: GeneratedEntry = {
            nodeId: node.id,
            sent: node,
            placement: node.expandPlacement ?? "children",
            preview,
            readAt: new Date().toISOString()
        };
        const index = this.entries.findIndex(item => item.nodeId === node.id);
        this.entries =
            index === -1
                ? [...this.entries, entry]
                : this.entries.map((item, at) => (at === index ? entry : item));
    }

    private removeEntry(nodeId: string): void {
        if (this.entries.some(entry => entry.nodeId === nodeId)) {
            this.entries = this.entries.filter(entry => entry.nodeId !== nodeId);
        }
    }
}

export const GeneratedRowsPresenter = Abstraction.createImplementation({
    implementation: GeneratedRowsPresenterImpl,
    dependencies: [PreviewListNodesUseCase]
});
