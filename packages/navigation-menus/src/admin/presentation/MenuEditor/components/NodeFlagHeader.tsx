import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { ReactComponent as PreviousIcon } from "@webiny/icons/arrow_upward.svg";
import { ReactComponent as NextIcon } from "@webiny/icons/arrow_downward.svg";
import type { CopyEditorPresenter } from "~/admin/presentation/MenuEditor/CopyEditor/abstractions.js";
import type { NodeCopyVm } from "~/admin/presentation/MenuEditor/NodeForm/NodeCopyVm.js";
import { MarkButton } from "./MarkButton.js";
import { MARK_REVIEWED_TEXT } from "./markReviewedText.js";

const MARK_TRANSLATED_TEXT = "Mark as translated";
const PREVIOUS_FLAGGED_TEXT = "Previous flagged node";
const NEXT_FLAGGED_TEXT = "Next flagged node";

export interface NodeFlagHeaderProps {
    copy: NodeCopyVm | null;
    flaggedText: string;
    nodeId: string;
    copyEditor: CopyEditorPresenter.Interface;
    showMarks?: boolean;
}

export const NodeFlagHeader = createReactiveComponent(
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
