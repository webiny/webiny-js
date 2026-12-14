import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Dialog, List } from "@webiny/admin-ui";
import type { ListPreviewPresenter, ListPreviewVm } from "../ListPreview/abstractions.js";
import { ListPreviewRowItem } from "./ListPreviewRowItem.js";

const titleText = (title: string): string => `${title} · preview`;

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
                title={titleText(vm.title)}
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
