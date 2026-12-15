import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Dialog } from "@webiny/admin-ui";
import { List } from "@webiny/admin-ui";
import type { ListPreviewPresenter } from "~/admin/presentation/MenuEditor/ListPreview/abstractions.js";
import type { ListPreviewVm } from "~/admin/presentation/MenuEditor/ListPreview/abstractions.js";
import { ListPreviewDialogTitle } from "~/admin/presentation/MenuEditor/ListPreview/ListPreviewDialogTitle.js";
import { ListPreviewRowItem } from "./ListPreviewRowItem.js";

export interface ListPreviewDialogProps {
    preview: ListPreviewPresenter.Interface;
    vm: ListPreviewVm;
}

/** Every row of the selected list node's preview (the widget's "Show all (n)"). */
export const ListPreviewDialog = createReactiveComponent(
    ({ preview, vm }: ListPreviewDialogProps) => {
        return (
            <Dialog
                open={vm.dialogOpen}
                onOpenChange={open => {
                    if (!open) {
                        preview.closeDialog();
                    }
                }}
                title={ListPreviewDialogTitle.of(vm.title)}
            >
                <List>
                    {vm.allRows.map(row => (
                        <ListPreviewRowItem key={row.key} row={row} />
                    ))}
                </List>
            </Dialog>
        );
    }
);
