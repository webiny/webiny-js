import type { NodeCopyInput, NodeCopyVm, NodeProblemVm } from "./NodeCopyVm.js";

// Placeholders (7f Decision 11).
const NOT_LIVE_TEXT = "The target of this node is unpublished or deleted. Pick another one.";

/** The copy parts of the selected node's form (7f Decision 11). */
export class NodeCopy {
    private constructor(private readonly input: NodeCopyInput) {}

    static from(input: NodeCopyInput): NodeCopy {
        return new NodeCopy(input);
    }

    toVm(): NodeCopyVm {
        const { node, editable } = this.input;
        return {
            originalTitle: this.originalTitle(),
            originalTitleLabel: `Original title (${this.input.sourceLanguageLabel})`,
            originalUsesTypeTitle: this.originalUsesTypeTitle(),
            wasText: this.wasText(),
            canMarkTranslated: node.needsTranslation === true,
            canMarkReviewed: node.changedBySync === true || node.movedBySync === true,
            marksDisabled: !editable,
            readOnlyReason: this.input.readOnlyReason,
            flaggedText: this.flaggedText(),
            problem: this.problem(),
            lockNonTranslatable: node.sourceNodeId !== undefined
        };
    }

    private originalTitle(): string | null {
        const { node, originalTitles } = this.input;
        if (node.sourceNodeId === undefined) {
            return null;
        }
        return originalTitles.titleOf(node.sourceNodeId);
    }

    private originalUsesTypeTitle(): string | null {
        const { node, originalTitles } = this.input;
        if (node.sourceNodeId === undefined) {
            return null;
        }
        const type = originalTitles.typeOf(node.sourceNodeId);
        if (type === null || originalTitles.titleOf(node.sourceNodeId) !== null) {
            return null;
        }
        return `Uses the ${this.input.typeLabel(type)} title`;
    }

    private wasText(): string | null {
        const { node, sourceLanguageLabel } = this.input;
        if (node.sourceTitleBefore === undefined) {
            return null;
        }
        return `${sourceLanguageLabel} changed in the last sync (was "${node.sourceTitleBefore}").`;
    }

    private flaggedText(): string {
        const position = this.input.flaggedPosition;
        if (!position || position.total === 0) {
            return "";
        }
        if (position.index === null) {
            return `${position.total} flagged`;
        }
        return `Node ${position.index} of ${position.total} flagged`;
    }

    /** Picking is an edit: no action while the editor does not accept edits. */
    private pickActionText(): string | null {
        if (!this.input.editable) {
            return null;
        }
        return this.input.pickText;
    }

    private problem(): NodeProblemVm | null {
        const { issues, node, languageLabel, sourceLanguageLabel } = this.input;
        if (issues.some(issue => issue.code === "notLive")) {
            return { variant: "warning", text: NOT_LIVE_TEXT, actionText: this.pickActionText() };
        }
        if (issues.some(issue => issue.code === "missingTranslation") || node.missingTranslation) {
            return {
                variant: "info",
                text: `There is no ${languageLabel} version of this target yet. It links to the ${sourceLanguageLabel} one until there is.`,
                actionText: null
            };
        }
        return null;
    }
}
