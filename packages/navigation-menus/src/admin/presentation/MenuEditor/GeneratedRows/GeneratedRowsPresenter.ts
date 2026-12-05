import { makeAutoObservable, computed, observableRef, runInAction } from "mobx";
import type { ListNodePreview, ListNodeQueryError } from "~/admin/domain/ListNodePreview.js";
import type { GeneratedRows } from "~/admin/domain/menuTree/toTreeNodes.js";
import { listNodesInOrder } from "~/admin/domain/menuTree/treeQueries.js";
import { PreviewListNodesUseCase } from "~/admin/features/PreviewListNodes/abstractions.js";
import { MAX_LIST_NODES } from "~/shared/menuTree.js";
import { GeneratedRowsPresenter as Abstraction, PREVIEW_ROWS } from "./abstractions.js";
import type {
    GeneratedRowsRefreshInput,
    GeneratedRowsVm,
    IGeneratedRowsPresenter
} from "./abstractions.js";

/** The preview of one sent list node with the placement it had when sent. */
interface GeneratedEntry {
    nodeId: string;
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

    constructor(private readonly previewListNodes: PreviewListNodesUseCase.Interface) {
        makeAutoObservable<
            GeneratedRowsPresenterImpl,
            "entries" | "shownAll" | "sequence" | "previewListNodes"
        >(this, {
            vm: computed,
            entries: observableRef,
            shownAll: observableRef,
            sequence: false,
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
        try {
            const previews = await this.previewListNodes.execute(input.menuId, nodes);
            if (sequence !== this.sequence) {
                return;
            }
            const byNodeId = new Map(previews.map(preview => [preview.nodeId, preview]));
            const entries: GeneratedEntry[] = [];
            for (const node of nodes) {
                const preview = byNodeId.get(node.id);
                if (preview) {
                    entries.push({
                        nodeId: node.id,
                        placement: node.expandPlacement ?? "children",
                        preview
                    });
                }
            }
            runInAction(() => {
                this.entries = entries;
                this.loading = false;
            });
        } catch {
            if (sequence !== this.sequence) {
                return;
            }
            // Nothing is shown to the user for now (designer question, Decision 15).
            runInAction(() => {
                this.entries = [];
                this.loading = false;
            });
        }
    }

    showAll(listNodeId: string): void {
        if (!this.shownAll.includes(listNodeId)) {
            this.shownAll = [...this.shownAll, listNodeId];
        }
    }

    setShowGenerated(show: boolean): void {
        this.showGenerated = show;
    }

    reset(): void {
        this.sequence += 1;
        this.entries = [];
        this.shownAll = [];
        this.showGenerated = true;
        this.loading = false;
    }
}

export const GeneratedRowsPresenter = Abstraction.createImplementation({
    implementation: GeneratedRowsPresenterImpl,
    dependencies: [PreviewListNodesUseCase]
});
