import React from "react";
import { observer } from "mobx-react-lite";
import { Button, IconButton, Text } from "@webiny/admin-ui";
import { ReactComponent as PreviousIcon } from "@webiny/icons/keyboard_arrow_up.svg";
import { ReactComponent as NextIcon } from "@webiny/icons/keyboard_arrow_down.svg";
import { DisabledWithReason } from "../../MenuList/components/DisabledWithReason.js";
import type { CopyEditorPresenter } from "../CopyEditor/abstractions.js";
import type { NodeCopyVm } from "../NodeForm/NodeCopyVm.js";

// Placeholders (7f Decisions 5, 8, 11).
const MARK_TRANSLATED_TEXT = "Mark as translated";
const MARK_REVIEWED_TEXT = "Mark as reviewed";
const PREVIOUS_FLAGGED_TEXT = "Previous flagged node";
const NEXT_FLAGGED_TEXT = "Next flagged node";

export interface NodeCopyHeaderProps {
    copy: NodeCopyVm;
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

/** The marks of the node and the walk over the flagged nodes, in the node form header. */
export const NodeCopyHeader = observer(
    ({ copy, nodeId, copyEditor, showMarks = true }: NodeCopyHeaderProps) => {
        let walk: React.ReactNode = null;
        if (copy.flaggedText) {
            walk = (
                <>
                    <Text size={"sm"}>{copy.flaggedText}</Text>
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
        if (showMarks && copy.canMarkTranslated) {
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
        if (showMarks && copy.canMarkReviewed) {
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
