import type { BaseSelection, LexicalEditor, RangeSelection } from "lexical";
import { $findMatchingParent, $isElementNode, $isRangeSelection, $isTextNode } from "lexical";
import { createDOMRange } from "@lexical/selection";
import { $isLinkNode } from "@webiny/lexical-nodes";

/**
 * The selection a link is made from. Except for `equals`, its methods read the content: call them
 * where the selection was read, inside the editor's `read` or `update`.
 */
export class LinkSelection {
    // Lexical can change a selection in place, so its position is kept from when it was read.
    private readonly position: string;

    private constructor(private readonly selection: RangeSelection) {
        const { anchor, focus } = selection;
        this.position = `${anchor.key}:${anchor.offset}-${focus.key}:${focus.offset}`;
    }

    /** `null` when it isn't a range selection: a link can't be made from anything else. */
    static from(selection: BaseSelection | null): LinkSelection | null {
        return $isRangeSelection(selection) ? new LinkSelection(selection) : null;
    }

    /** Whether both are at the same place in the content. */
    equals(other: LinkSelection | null): boolean {
        return other !== null && this.position === other.position;
    }

    /** Whether the whole selection is inside one link. */
    isInLink(): boolean {
        const anchorLink = $findMatchingParent(this.selection.anchor.getNode(), $isLinkNode);
        const focusLink = $findMatchingParent(this.selection.focus.getNode(), $isLinkNode);
        return anchorLink !== null && anchorLink.is(focusLink);
    }

    /** Whether the selection has anything a link can wrap: an empty paragraph, for one, doesn't. */
    canBeLinked(): boolean {
        return this.selection.getNodes().some(node => !$isElementNode(node) || node.isInline());
    }

    /** Where the selection is on the page. */
    getRange(editor: LexicalEditor): Range | null {
        const { anchor, focus } = this.selection;
        return createDOMRange(
            editor,
            anchor.getNode(),
            anchor.offset,
            focus.getNode(),
            focus.offset
        );
    }

    /**
     * What becomes a link when the form is saved. With only a cursor in the text, that's the whole
     * text node (see `toggleLink`).
     */
    getLinkedRange(editor: LexicalEditor): Range | null {
        const [node] = this.selection.getNodes();
        if (this.selection.isCollapsed() && $isTextNode(node)) {
            return createDOMRange(editor, node, 0, node, node.getTextContentSize());
        }
        return this.getRange(editor);
    }
}
