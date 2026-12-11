import React from "react";
import { observer } from "mobx-react-lite";
import { Button, IconButton, Text } from "@webiny/admin-ui";
import { ReactComponent as PreviousIcon } from "@webiny/icons/arrow_upward.svg";
import { ReactComponent as NextIcon } from "@webiny/icons/arrow_downward.svg";
import { DisabledWithReason } from "../../components/DisabledWithReason.js";
import type { CopyEditorPresenter } from "../CopyEditor/abstractions.js";
import type { NodeCopyVm } from "../NodeForm/NodeCopyVm.js";

// Placeholders (7f Decisions 5, 8, 11).
const MARK_TRANSLATED_TEXT = "Mark as translated";
const MARK_REVIEWED_TEXT = "Mark as reviewed";
const PREVIOUS_FLAGGED_TEXT = "Previous flagged node";
const NEXT_FLAGGED_TEXT = "Next flagged node";

export interface NodeFlagHeaderProps {
    /** Null in an original: only the walk shows (A93). */
    copy: NodeCopyVm | null;
    /** "Node 2 of 5 flagged"; "" hides the walk. */
    flaggedText: string;
    nodeId: string;
    copyEditor: CopyEditorPresenter.Interface;
    /** False in a read-only editor: only the walk shows. */
    showMarks?: boolean;
}

interface MarkButtonProps {
    copy: NodeCopyVm;
    children: React.ReactElement;
}

/** A disabled mark explains why when it can; while saving there is no reason. */
const MarkButton = ({ copy, children }: MarkButtonProps) => {
    if (!copy.marksDisabled || !copy.readOnlyReason) {
        return children;
    }
    return <DisabledWithReason reason={copy.readOnlyReason}>{children}</DisabledWithReason>;
};

/**
 * The node form header's walk over the flagged nodes, in any menu, and a copy's marks of the node
 * (A93: an original gets the walk only).
 */
export const NodeFlagHeader = observer(
    ({ copy, flaggedText, nodeId, copyEditor, showMarks = true }: NodeFlagHeaderProps) => {
        let walk: React.ReactNode = null;
        if (flaggedText) {
            walk = (
                <>
                    <Text size={"sm"}>{flaggedText}</Text>
                    <IconButton
                        icon={<PreviousIcon />}
                        variant={"ghost"}
                        size={"sm"}
                        aria-label={PREVIOUS_FLAGGED_TEXT}
                        onClick={() => copyEditor.selectFlagged("previous")}
                    />
                    <IconButton
                        icon={<NextIcon />}
                        variant={"ghost"}
                        size={"sm"}
                        aria-label={NEXT_FLAGGED_TEXT}
                        onClick={() => copyEditor.selectFlagged("next")}
                    />
                </>
            );
        }

        let markTranslated: React.ReactNode = null;
        if (copy && showMarks && copy.canMarkTranslated) {
            markTranslated = (
                <MarkButton copy={copy}>
                    <Button
                        variant={"secondary"}
                        size={"sm"}
                        text={MARK_TRANSLATED_TEXT}
                        disabled={copy.marksDisabled}
                        onClick={() => copyEditor.markTranslated([nodeId])}
                    />
                </MarkButton>
            );
        }

        let markReviewed: React.ReactNode = null;
        if (copy && showMarks && copy.canMarkReviewed) {
            markReviewed = (
                <MarkButton copy={copy}>
                    <Button
                        variant={"ghost"}
                        size={"sm"}
                        text={MARK_REVIEWED_TEXT}
                        disabled={copy.marksDisabled}
                        onClick={() => copyEditor.markReviewed([nodeId])}
                    />
                </MarkButton>
            );
        }

        return (
            <>
                {walk}
                {markTranslated}
                {markReviewed}
            </>
        );
    }
);
