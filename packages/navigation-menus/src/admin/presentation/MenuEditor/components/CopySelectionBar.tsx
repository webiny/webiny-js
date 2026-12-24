import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { CopyEditorPresenter } from "~/admin/presentation/MenuEditor/CopyEditor/abstractions.js";
import { MARK_REVIEWED_TEXT } from "./markReviewedText.js";

const MARK_TRANSLATED_TEXT = "Mark as translated";
const CLEAR_TEXT = "Clear selection";

export interface CopySelectionBarProps {
    presenter: CopyEditorPresenter.Interface;
}

export const CopySelectionBar = createReactiveComponent(({ presenter }: CopySelectionBarProps) => {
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
