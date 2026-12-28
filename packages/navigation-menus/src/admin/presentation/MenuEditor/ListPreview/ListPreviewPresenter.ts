import { makeAutoObservable } from "mobx";
import { compareStructural } from "mobx";
import { computed } from "mobx";
import { observableRef } from "mobx";
import { reaction } from "mobx";
import { runInAction } from "mobx";
import type { IReactionDisposer } from "mobx";
import type { ListNodePreview } from "~/admin/domain/ListNodePreview.js";
import type { ListNodePreviewIssue } from "~/admin/domain/ListNodePreview.js";
import type { ListPreviewNode } from "~/admin/domain/ListNodePreview.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import { EditorTree } from "~/admin/domain/menuTree/EditorTree.js";
import { PreviewListNodesUseCase } from "~/admin/features/PreviewListNodes/abstractions/index.js";
import type { EditorHost } from "~/admin/presentation/MenuEditor/EditorHost.js";
import { PREVIEW_ROWS } from "~/admin/presentation/MenuEditor/GeneratedRows/abstractions.js";
import { ValidationIssues } from "~/admin/presentation/MenuEditor/ValidationIssues.js";
import { ListPreviewPresenter as Abstraction } from "./abstractions.js";
import type { ListPreviewNotReady } from "./abstractions.js";
import type { ListPreviewRow } from "./abstractions.js";
import type { ListPreviewVm } from "./abstractions.js";
import type { QueryInvalidPreviewSignal } from "./abstractions.js";

const DEBOUNCE_MS = 600;
const TITLE_REQUIRED = "titleRequired";
const DATA_PATH = "data";
const DATA_PREFIX = "data.";

const HIDDEN_VM: ListPreviewVm = {
    visible: false,
    requested: false,
    loading: false,
    title: "",
    rows: [],
    allRows: [],
    dialogOpen: false,
    shown: 0,
    total: null,
    notReady: null,
    issues: [],
    generalIssues: [],
    queryError: null,
    failed: false,
    signal: null
};

interface PreviewTarget {
    menuId: string;
    node: EditorNode;
}

interface PreviewAnswer {
    node: EditorNode;
    preview: ListNodePreview;
}

interface WatchKey {
    nodeId: string | null;
    visible: boolean;
    data: Record<string, unknown> | null;
    placement: string | null;
    titleEmpty: boolean;
}

class ListPreviewPresenterImpl implements Abstraction.Interface {
    private host: EditorHost | null = null;
    private answer: PreviewAnswer | null = null;
    private loading = false;
    private failed = false;
    private dialogOpen = false;
    private requested = false;
    private sequence = 0;
    private timer: ReturnType<typeof setTimeout> | null = null;
    private disposers: IReactionDisposer[] = [];

    constructor(private readonly previewListNodes: PreviewListNodesUseCase.Interface) {
        makeAutoObservable<
            ListPreviewPresenterImpl,
            | "host"
            | "answer"
            | "loading"
            | "failed"
            | "dialogOpen"
            | "requested"
            | "sequence"
            | "timer"
            | "disposers"
            | "previewListNodes"
        >(this, {
            vm: computed,
            host: observableRef,
            answer: observableRef,
            loading: true,
            failed: true,
            dialogOpen: true,
            requested: true,
            sequence: false,
            timer: false,
            disposers: false,
            previewListNodes: false
        });
    }

    get vm(): ListPreviewVm {
        const host = this.host;
        const target = this.target();
        if (!host || !target) {
            return HIDDEN_VM;
        }
        const title = host.nodeLabel(target.node);
        const answer = this.answer?.node.id === target.node.id ? this.answer : null;
        const signal = answer ? ListPreviewPresenterImpl.signalOf(answer) : null;
        if (!answer || this.failed) {
            return {
                ...HIDDEN_VM,
                visible: true,
                requested: this.requested,
                loading: this.loading,
                title,
                dialogOpen: this.dialogOpen,
                failed: this.failed,
                signal
            };
        }
        const { preview } = answer;
        const rows = preview.nodes.map(item => ListPreviewPresenterImpl.toRow(item));
        const notReady = ListPreviewPresenterImpl.notReadyOf(answer);
        let generalIssues: string[] = [];
        if (!notReady) {
            generalIssues = ListPreviewPresenterImpl.generalIssuesOf(
                answer.node.id,
                preview.issues
            );
        }
        return {
            visible: true,
            requested: this.requested,
            loading: this.loading,
            title,
            rows: rows.slice(0, PREVIEW_ROWS),
            allRows: rows,
            dialogOpen: this.dialogOpen,
            shown: rows.length,
            total: preview.totalCount,
            notReady,
            issues: preview.issues,
            generalIssues,
            queryError: preview.queryError?.message ?? null,
            failed: false,
            signal
        };
    }

    attach(host: EditorHost): void {
        this.host = host;
        this.watch();
    }

    load(): void {
        if (!this.target()) {
            return;
        }
        this.requested = true;
        void this.request();
    }

    openDialog(): void {
        this.dialogOpen = true;
    }

    closeDialog(): void {
        this.dialogOpen = false;
    }

    reset(): void {
        this.clearTimer();
        this.sequence += 1;
        this.answer = null;
        this.loading = false;
        this.failed = false;
        this.dialogOpen = false;
        this.requested = false;
        // A view mounted again (StrictMode, Fast Refresh) loads again on the same presenter.
        if (this.host && this.disposers.length === 0) {
            this.watch();
        }
    }

    dispose(): void {
        this.clearTimer();
        this.sequence += 1;
        for (const dispose of this.disposers) {
            dispose();
        }
        this.disposers = [];
    }

    private watch(): void {
        this.disposers.push(
            reaction(
                () => this.watchKey(),
                (key, previous) => this.follow(key, previous),
                { equals: ListPreviewPresenterImpl.sameWatchKey, fireImmediately: true }
            ),
            // Expanding a node asks for its preview: a tree load that lands while idle is shown.
            reaction(
                () => this.idleTreePreview(),
                preview => this.pickUp(preview)
            )
        );
    }

    private idleTreePreview(): ListNodePreview | null {
        const target = this.target();
        if (this.requested || !target) {
            return null;
        }
        return this.treePreview(target);
    }

    private pickUp(preview: ListNodePreview | null): void {
        const target = this.target();
        if (!preview || this.requested || !target) {
            return;
        }
        this.answer = { node: target.node, preview };
        this.requested = true;
    }

    // Only for the node's current input: an adopted answer can be for an edit since reverted.
    private treePreview(target: PreviewTarget): ListNodePreview | null {
        const host = this.host;
        if (!host || !host.vm.expandedIds.includes(target.node.id)) {
            return null;
        }
        const { generated } = host;
        if (generated.vm.loadingIds.includes(target.node.id)) {
            return null;
        }
        return generated.previewFor(target.node);
    }

    private follow(key: WatchKey, previous: WatchKey | undefined): void {
        const selectionChanged =
            previous === undefined ||
            previous.nodeId !== key.nodeId ||
            previous.visible !== key.visible;
        if (selectionChanged) {
            this.select(key);
            return;
        }
        if (key.visible && this.requested) {
            this.schedule();
        }
    }

    private select(key: WatchKey): void {
        this.clearTimer();
        this.sequence += 1;
        this.answer = null;
        this.loading = false;
        this.failed = false;
        this.dialogOpen = false;
        this.requested = false;
        const target = this.target();
        if (!key.visible || !target) {
            return;
        }
        this.pickUp(this.treePreview(target));
    }

    private schedule(): void {
        this.clearTimer();
        this.sequence += 1;
        this.loading = this.answer === null;
        this.timer = setTimeout(() => {
            this.timer = null;
            void this.request();
        }, DEBOUNCE_MS);
    }

    private async request(): Promise<void> {
        const target = this.target();
        if (!target) {
            return;
        }
        this.clearTimer();
        this.sequence += 1;
        const sequence = this.sequence;
        this.loading = true;
        const node: EditorNode = { ...target.node, children: [] };
        const result = await this.previewListNodes.execute(target.menuId, [node]);
        if (sequence !== this.sequence) {
            return;
        }
        let preview: ListNodePreview | null = null;
        if (result.isOk()) {
            preview = result.value.find(item => item.nodeId === node.id) ?? null;
        }
        if (!preview) {
            runInAction(() => {
                this.loading = false;
                this.failed = true;
            });
            return;
        }
        runInAction(() => {
            this.answer = { node, preview };
            this.loading = false;
            this.failed = false;
        });
        // The tree's preview rows follow the widget with no extra call, expanded or not.
        this.host?.generated.adopt(node, preview);
    }

    private clearTimer(): void {
        if (this.timer !== null) {
            clearTimeout(this.timer);
            this.timer = null;
        }
    }

    private watchKey(): WatchKey {
        const target = this.target();
        if (!target) {
            return {
                nodeId: this.host?.vm.selectedId ?? null,
                visible: false,
                data: null,
                placement: null,
                titleEmpty: false
            };
        }
        const { node } = target;
        return {
            nodeId: node.id,
            visible: true,
            data: node.data,
            placement: node.expandPlacement ?? null,
            titleEmpty: !node.title
        };
    }

    // The API needs the user to be able to edit menus.
    private target(): PreviewTarget | null {
        const host = this.host;
        const id = host?.vm.selectedId ?? null;
        if (!host || id === null || !host.vm.canEdit) {
            return null;
        }
        const node = EditorTree.findNode(host.vm.tree, id);
        if (!node) {
            return null;
        }
        const nodeType = host.vm.nodeTypes.find(item => item.type === node.type);
        if (!nodeType?.expands) {
            return null;
        }
        return { menuId: host.vm.menuId, node };
    }

    private static sameWatchKey(a: WatchKey, b: WatchKey): boolean {
        return (
            a.nodeId === b.nodeId &&
            a.visible === b.visible &&
            a.placement === b.placement &&
            a.titleEmpty === b.titleEmpty &&
            compareStructural(a.data, b.data)
        );
    }

    private static issueTail(nodeId: string, path: string): string {
        const prefix = `nodes.${nodeId}`;
        if (path === prefix) {
            return "";
        }
        return path.startsWith(`${prefix}.`) ? path.slice(prefix.length + 1) : path;
    }

    private static isDataTail(tail: string): boolean {
        return tail === DATA_PATH || tail.startsWith(DATA_PREFIX);
    }

    private static isMissing(value: unknown): boolean {
        return value === undefined || value === null || value === "";
    }

    // A new list without a model or a title is not ready, not in error.
    private static notReadyOf(answer: PreviewAnswer): ListPreviewNotReady | null {
        const { node, preview } = answer;
        if (preview.issues.length === 0) {
            return null;
        }
        let title = false;
        let data = false;
        for (const issue of preview.issues) {
            if (issue.code === TITLE_REQUIRED) {
                title = true;
                continue;
            }
            const tail = ListPreviewPresenterImpl.issueTail(node.id, issue.path);
            if (!tail.startsWith(DATA_PREFIX)) {
                return null;
            }
            const key = tail.slice(DATA_PREFIX.length).split(".")[0];
            if (!ListPreviewPresenterImpl.isMissing(node.data[key])) {
                return null;
            }
            data = true;
        }
        if (title && data) {
            return "both";
        }
        return title ? "title" : "data";
    }

    private static generalIssuesOf(nodeId: string, issues: ListNodePreviewIssue[]): string[] {
        const withNode = issues.map(item => ({ ...item, nodeId }));
        const mapped = ValidationIssues.map(withNode);
        return mapped.byNode[nodeId]?.other ?? [];
    }

    private static signalOf(answer: PreviewAnswer): QueryInvalidPreviewSignal {
        const hasDataIssue = answer.preview.issues.some(item => {
            const tail = ListPreviewPresenterImpl.issueTail(answer.node.id, item.path);
            return ListPreviewPresenterImpl.isDataTail(tail);
        });
        return { hasDataIssue, hasQueryError: answer.preview.queryError !== null };
    }

    private static toRow(item: ListPreviewNode): ListPreviewRow {
        let reason: ListPreviewRow["reason"] = null;
        if (item.reason === "unsafeUrl") {
            reason = "unsafeUrl";
        } else if (item.reason === "noUrl" || item.url === null) {
            reason = "noUrl";
        }
        return { key: item.key, title: item.title, url: item.url, reason };
    }
}

export const ListPreviewPresenter = Abstraction.createImplementation({
    implementation: ListPreviewPresenterImpl,
    dependencies: [PreviewListNodesUseCase]
});
