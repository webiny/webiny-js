import React from "react";
import { observer } from "mobx-react-lite";
import { Button, Text } from "@webiny/admin-ui";
import { CopyEditorPresenter } from "../CopyEditor/abstractions.js";

// Placeholders (7f Decisions 7, 15; brief: "n selected - Mark as translated").
const MARK_TRANSLATED_TEXT = "Mark as translated";
const MARK_REVIEWED_TEXT = "Mark as reviewed";
const CLEAR_TEXT = "Clear selection";

export interface CopySelectionBarProps {
    presenter: CopyEditorPresenter.Interface;
}

/** The bulk marks above the tree while nodes are selected (7f Decision 7). */
export const CopySelectionBar = observer(({ presenter }: CopySelectionBarProps) => {
    const { vm } = presenter;
    if (!vm.active || vm.selectedIds.length === 0) {
        return null;
    }

    return (
        <div className={"flex items-center gap-sm"}>
            <Text>{`${vm.selectedIds.length} selected`}</Text>
            <Button
                variant={"secondary"}
                size={"sm"}
                text={MARK_TRANSLATED_TEXT}
                disabled={!vm.editable || !vm.canMarkTranslated}
                onClick={() => presenter.markTranslated(vm.selectedIds)}
            />
            <Button
                variant={"ghost"}
                size={"sm"}
                text={MARK_REVIEWED_TEXT}
                disabled={!vm.editable || !vm.canMarkReviewed}
                onClick={() => presenter.markReviewed(vm.selectedIds)}
            />
            <Button
                variant={"ghost"}
                size={"sm"}
                text={CLEAR_TEXT}
                onClick={() => presenter.clearSelection()}
            />
        </div>
    );
});
