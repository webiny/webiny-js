import { makeAutoObservable, computed, observableRef, runInAction } from "mobx";
import type { ListNodePreview, ListNodeQueryError } from "~/admin/domain/ListNodePreview.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { GeneratedRows } from "~/admin/domain/menuTree/toTreeNodes.js";
import { listNodesInOrder } from "~/admin/domain/menuTree/treeQueries.js";
import { PreviewListNodesUseCase } from "~/admin/features/PreviewListNodes/abstractions.js";
import { MAX_LIST_NODES } from "~/shared/menuTree.js";
import { sameListPreviewInput } from "../sameListPreviewInput.js";
import { GeneratedRowsPresenter as Abstraction, PREVIEW_ROWS } from "./abstractions.js";
import type {
    GeneratedRowsRefreshInput,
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
}

class GeneratedRowsPresenterImpl implements IGeneratedRowsPresenter {
    private entries: GeneratedEntry[] = [];
    /** List node ids whose "Show all (n)" was used. */
    private shownAll: string[] = [];
    private showGenerated = true;
    private loading = false;
    /** Each `refresh` and `reset` takes the next number; an older result is dropped. */
    private sequence = 0;
    /** Each `adopt` takes the next number; a refresh keeps nodes adopted after it started. */
    private adoptions = 0;
    /** List node id to the `adoptions` number of its last adopt. */
    private adoptedAt = new Map<string, number>();

    constructor(private readonly previewListNodes: PreviewListNodesUseCase.Interface) {
        makeAutoObservable<
            GeneratedRowsPresenterImpl,
            "entries" | "shownAll" | "sequence" | "adoptions" | "adoptedAt" | "previewListNodes"
        >(this, {
            vm: computed,
            entries: observableRef,
            shownAll: observableRef,
            sequence: false,
            adoptions: false,
            adoptedAt: false,
            previewListNodes: false
        });
    }

    get vm(): GeneratedRowsVm {
        const rows: Record<string, GeneratedRows> = {};
        const counts: Record<string, number> = {};
        const queryErrors: Record<string, ListNodeQueryError> = {};
        let generatedCount = 0;
        for (const entry of this.entries) {
            const { nodes, queryError } = entry.preview;
            const all = this.shownAll.includes(entry.nodeId);
            const shown = all ? nodes : nodes.slice(0, PREVIEW_ROWS);
            rows[entry.nodeId] = {
                placement: entry.placement,
                rows: shown.map(node => ({ key: node.key, title: node.title, url: node.url })),
                showAllCount: shown.length < nodes.length ? nodes.length : null
            };
            counts[entry.nodeId] = nodes.length;
            if (queryError) {
                queryErrors[entry.nodeId] = queryError;
            }
            generatedCount += nodes.length;
        }
        return {
            rows,
            counts,
            queryErrors,
            generatedCount,
            showGenerated: this.showGenerated,
            loading: this.loading
        };
    }

    async refresh(input: GeneratedRowsRefreshInput): Promise<void> {
        this.sequence += 1;
        const sequence = this.sequence;
        const startedAt = this.adoptions;
        // Over the list limit (a sync can push a copy past it) only the first ones are sent.
        const nodes = input.enabled
            ? listNodesInOrder(input.tree, input.kinds).slice(0, MAX_LIST_NODES)
            : [];
        if (nodes.length === 0) {
            this.entries = [];
            this.loading = false;
            return;
        }
        this.loading = true;
        const result = await this.previewListNodes.execute(input.menuId, nodes);
        if (sequence !== this.sequence) {
            return;
        }
        if (result.isFail()) {
            // Nothing is shown to the user for now (designer question, Decision 15).
            runInAction(() => {
                this.entries = this.adoptedSince(startedAt);
                this.loading = false;
            });
            return;
        }
        const byNodeId = new Map(result.value.map(preview => [preview.nodeId, preview]));
        const entries: GeneratedEntry[] = [];
        const adopted = this.adoptedSince(startedAt);
        for (const node of nodes) {
            const kept = adopted.find(entry => entry.nodeId === node.id);
            if (kept) {
                entries.push(kept);
                continue;
            }
            const preview = byNodeId.get(node.id);
            if (preview) {
                entries.push({
                    nodeId: node.id,
                    sent: node,
                    placement: node.expandPlacement ?? "children",
                    preview
                });
            }
        }
        runInAction(() => {
            this.entries = entries;
            this.loading = false;
        });
    }

    showAll(listNodeId: string): void {
        if (!this.shownAll.includes(listNodeId)) {
            this.shownAll = [...this.shownAll, listNodeId];
        }
    }

    setShowGenerated(show: boolean): void {
        this.showGenerated = show;
    }

    adopt(node: EditorNode, preview: ListNodePreview): void {
        const nodeId = node.id;
        this.adoptions += 1;
        this.adoptedAt.set(nodeId, this.adoptions);
        const entry: GeneratedEntry = {
            nodeId,
            sent: node,
            placement: node.expandPlacement ?? "children",
            preview
        };
        const index = this.entries.findIndex(item => item.nodeId === nodeId);
        this.entries =
            index === -1
                ? [...this.entries, entry]
                : this.entries.map((item, at) => (at === index ? entry : item));
    }

    previewOf(nodeId: string): ListNodePreview | null {
        return this.entries.find(entry => entry.nodeId === nodeId)?.preview ?? null;
    }

    previewFor(node: EditorNode): ListNodePreview | null {
        const entry = this.entries.find(item => item.nodeId === node.id);
        return entry && sameListPreviewInput(entry.sent, node) ? entry.preview : null;
    }

    reset(): void {
        this.sequence += 1;
        this.adoptedAt.clear();
        this.entries = [];
        this.shownAll = [];
        this.showGenerated = true;
        this.loading = false;
    }

    /** The current entries of nodes adopted after the given `adoptions` number. */
    private adoptedSince(startedAt: number): GeneratedEntry[] {
        return this.entries.filter(entry => (this.adoptedAt.get(entry.nodeId) ?? 0) > startedAt);
    }
}

export const GeneratedRowsPresenter = Abstraction.createImplementation({
    implementation: GeneratedRowsPresenterImpl,
    dependencies: [PreviewListNodesUseCase]
});
