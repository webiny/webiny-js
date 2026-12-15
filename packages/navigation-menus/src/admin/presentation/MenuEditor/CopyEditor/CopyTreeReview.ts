import type { TagProps } from "@webiny/admin-ui";
import type { MenuNodeIssue } from "~/admin/domain/MenuBuildStatus.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { NodeKindResolver } from "~/admin/domain/menuTree/EditorNode.js";
import { ACCENT } from "~/admin/presentation/MenuEditor/RowFlags.js";
import { BROKEN_TEXT } from "~/admin/presentation/MenuEditor/RowFlags.js";
import { CHANGED_BY_SYNC_TEXT } from "~/admin/presentation/MenuEditor/RowFlags.js";
import { DESTRUCTIVE } from "~/admin/presentation/MenuEditor/RowFlags.js";
import { FIX_ERRORS_TEXT } from "~/admin/presentation/MenuEditor/RowFlags.js";
import { MISSING_TRANSLATION_TEXT } from "~/admin/presentation/MenuEditor/RowFlags.js";
import { MOVED_BY_SYNC_TEXT } from "~/admin/presentation/MenuEditor/RowFlags.js";
import { NEEDS_TRANSLATION_TEXT } from "~/admin/presentation/MenuEditor/RowFlags.js";
import { RULE_INVALID_TEXT } from "~/admin/presentation/MenuEditor/RowFlags.js";
import { UNKNOWN_TYPE_TEXT } from "~/admin/presentation/MenuEditor/RowFlags.js";
import { URL_NOT_BUILT_TEXT } from "~/admin/presentation/MenuEditor/RowFlags.js";
import { WARNING } from "~/admin/presentation/MenuEditor/RowFlags.js";
import { STATUS_LIGHT } from "~/admin/presentation/statusTag.js";
import { STATUS_STRONG } from "~/admin/presentation/statusTag.js";

export type CopyTreeFilter = "all" | "flagged" | "syncChanged";

/** Which menu is reviewed: a copy counts every kind, an original only the shared ones. */
export type ReviewScope = "copy" | "original";

const FILTER_MODES: string[] = ["all", "flagged", "syncChanged"];

export interface CopyTreeReviewInput {
    /** The working tree; it holds no tombstones. */
    tree: EditorNode[];
    kinds: NodeKindResolver;
    /** The build issues of the latest revision. */
    issuesOf: (nodeId: string) => MenuNodeIssue[];
    validationIds: ReadonlySet<string>;
    /** An original counts and walks only the shared kinds. */
    scope: ReviewScope;
}

export interface CopyProgress {
    nodes: number;
    translated: number;
    /** Rounded, 0 to 100; 0 without nodes. */
    percent: number;
}

export interface CopyFlagCount {
    text: string;
    variant: TagProps["variant"];
    count: number;
}

export interface CopyFilterResult {
    /** The matching nodes plus their ancestors, in display order. */
    ids: string[];
    /** The nodes that match the mode themselves. */
    matchIds: string[];
    /** The ancestors that do not match themselves. */
    mutedIds: string[];
    /** Every node in `ids` with a matching descendant. */
    ancestorIds: string[];
}

interface FlagKind {
    text: string;
    variant: TagProps["variant"];
    /** An original counts it too; translation and sync kinds are a copy's only. */
    shared: boolean;
}

interface ReviewEntry {
    id: string;
    parentIndex: number;
    translated: boolean;
    flagged: boolean;
    syncChanged: boolean;
    checkable: boolean;
    flagTexts: string[];
}

/** The flag kinds in display order. */
const FLAG_KINDS: FlagKind[] = [
    { text: NEEDS_TRANSLATION_TEXT, variant: WARNING, shared: false },
    { text: MISSING_TRANSLATION_TEXT, variant: ACCENT, shared: false },
    { text: BROKEN_TEXT, variant: DESTRUCTIVE, shared: true },
    { text: URL_NOT_BUILT_TEXT, variant: DESTRUCTIVE, shared: true },
    { text: RULE_INVALID_TEXT, variant: DESTRUCTIVE, shared: true },
    { text: UNKNOWN_TYPE_TEXT, variant: DESTRUCTIVE, shared: true },
    { text: FIX_ERRORS_TEXT, variant: DESTRUCTIVE, shared: true },
    { text: MOVED_BY_SYNC_TEXT, variant: STATUS_LIGHT, shared: false },
    { text: CHANGED_BY_SYNC_TEXT, variant: STATUS_STRONG, shared: false }
];

/** The kinds an original counts and walks. */
const SHARED_TEXTS: string[] = FLAG_KINDS.filter(kind => kind.shared).map(kind => kind.text);

/** The build issue codes that flag a node, and the flag kind each one counts under. */
const ISSUE_FLAG_TEXTS: Record<string, string> = {
    notLive: BROKEN_TEXT,
    urlNotBuilt: URL_NOT_BUILT_TEXT,
    generatedUrlNotBuilt: URL_NOT_BUILT_TEXT,
    queryInvalid: RULE_INVALID_TEXT
};

/** What the review shows about a tree: a copy's translation and sync state, any menu's problems. */
export class CopyTreeReview {
    private readonly byId = new Map<string, ReviewEntry>();

    private constructor(
        private readonly entries: ReviewEntry[],
        private readonly scope: ReviewScope
    ) {
        for (const entry of entries) {
            this.byId.set(entry.id, entry);
        }
    }

    /** Whether a value, such as a segmented control's, is a filter mode. */
    static isFilter(value: string): value is CopyTreeFilter {
        return FILTER_MODES.includes(value);
    }

    static from(input: CopyTreeReviewInput): CopyTreeReview {
        const entries: ReviewEntry[] = [];
        CopyTreeReview.collect(input, input.tree, -1, entries);
        return new CopyTreeReview(entries, input.scope);
    }

    progress(): CopyProgress {
        const translated = this.entries.filter(entry => entry.translated).length;
        const nodes = this.entries.length;
        const percent = nodes === 0 ? 0 : Math.round((translated / nodes) * 100);
        return { nodes, translated, percent };
    }

    flagCounts(): CopyFlagCount[] {
        const counts: CopyFlagCount[] = [];
        for (const kind of FLAG_KINDS) {
            if (this.scope === "original" && !kind.shared) {
                continue;
            }
            const count = this.entries.filter(entry => entry.flagTexts.includes(kind.text)).length;
            if (count > 0) {
                counts.push({ text: kind.text, variant: kind.variant, count });
            }
        }
        return counts;
    }

    orderedIds(): string[] {
        return this.entries.map(entry => entry.id);
    }

    flaggedIds(): string[] {
        return this.entries.filter(entry => entry.flagged).map(entry => entry.id);
    }

    syncChangedIds(): string[] {
        return this.entries.filter(entry => entry.syncChanged).map(entry => entry.id);
    }

    isCheckable(id: string): boolean {
        return this.byId.get(id)?.checkable === true;
    }

    filter(mode: CopyTreeFilter): CopyFilterResult | null {
        if (mode === "all") {
            return null;
        }
        const matches = this.entries.map(entry => CopyTreeReview.matchesMode(entry, mode));
        const hasMatchingDescendant = this.entries.map(() => false);
        // Parents come before their children, so one backwards pass reaches every ancestor.
        for (let index = this.entries.length - 1; index >= 0; index--) {
            const parentIndex = this.entries[index].parentIndex;
            if (parentIndex >= 0 && (matches[index] || hasMatchingDescendant[index])) {
                hasMatchingDescendant[parentIndex] = true;
            }
        }
        const result: CopyFilterResult = { ids: [], matchIds: [], mutedIds: [], ancestorIds: [] };
        this.entries.forEach((entry, index) => {
            if (!matches[index] && !hasMatchingDescendant[index]) {
                return;
            }
            result.ids.push(entry.id);
            if (matches[index]) {
                result.matchIds.push(entry.id);
            } else {
                result.mutedIds.push(entry.id);
            }
            if (hasMatchingDescendant[index]) {
                result.ancestorIds.push(entry.id);
            }
        });
        return result;
    }

    private static matchesMode(entry: ReviewEntry, mode: CopyTreeFilter): boolean {
        if (mode === "flagged") {
            return entry.flagged;
        }
        return entry.syncChanged;
    }

    private static collect(
        input: CopyTreeReviewInput,
        nodes: EditorNode[],
        parentIndex: number,
        entries: ReviewEntry[]
    ): void {
        for (const node of nodes) {
            const index = entries.length;
            entries.push(CopyTreeReview.entryOf(input, node, parentIndex));
            CopyTreeReview.collect(input, node.children, index, entries);
        }
    }

    private static entryOf(
        input: CopyTreeReviewInput,
        node: EditorNode,
        parentIndex: number
    ): ReviewEntry {
        const flagTexts: string[] = [];
        const add = (text: string): void => {
            if (!flagTexts.includes(text)) {
                flagTexts.push(text);
            }
        };

        if (node.needsTranslation) {
            add(NEEDS_TRANSLATION_TEXT);
        }
        if (node.missingTranslation) {
            add(MISSING_TRANSLATION_TEXT);
        }
        const issues = input.issuesOf(node.id);
        for (const issue of issues) {
            const text = ISSUE_FLAG_TEXTS[issue.code];
            if (text) {
                add(text);
            }
        }
        if (!input.kinds.isKnown(node.type)) {
            add(UNKNOWN_TYPE_TEXT);
        }
        if (input.validationIds.has(node.id)) {
            add(FIX_ERRORS_TEXT);
        }
        if (node.movedBySync) {
            add(MOVED_BY_SYNC_TEXT);
        } else if (node.changedBySync) {
            add(CHANGED_BY_SYNC_TEXT);
        }

        const changedBySync = Boolean(node.changedBySync) || Boolean(node.movedBySync);
        let flagged = flagTexts.some(text => text !== CHANGED_BY_SYNC_TEXT);
        if (input.scope === "original") {
            // A just-detached copy keeps its copy flags until it is saved.
            flagged = flagTexts.some(text => SHARED_TEXTS.includes(text));
        }

        return {
            id: node.id,
            parentIndex,
            translated: !node.needsTranslation && !node.missingTranslation,
            flagged,
            syncChanged: changedBySync,
            checkable: Boolean(node.needsTranslation) || changedBySync,
            flagTexts
        };
    }
}
