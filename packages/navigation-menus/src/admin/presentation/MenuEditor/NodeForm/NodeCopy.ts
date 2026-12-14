import type { NodeCopyInput } from "./NodeCopyVm.js";
import type { NodeCopyVm } from "./NodeCopyVm.js";
import type { NodeProblemVm } from "./NodeCopyVm.js";

const NOT_LIVE_TEXT = "The target of this node is unpublished or deleted. Pick another one.";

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
