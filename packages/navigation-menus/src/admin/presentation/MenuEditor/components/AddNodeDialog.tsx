import React from "react";
import { useState } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Dialog } from "@webiny/admin-ui";
import { Icon } from "@webiny/admin-ui";
import { Input } from "@webiny/admin-ui";
import { List } from "@webiny/admin-ui";
import { Separator } from "@webiny/admin-ui";
import { ReactComponent as SearchIcon } from "@webiny/icons/search.svg";
import type { AddNodeDialogState } from "../abstractions.js";
import type { MenuEditorPresenter } from "../abstractions.js";
import { groupNodeTypes } from "../nodeTypeGroups.js";
import { NodeTypeItem } from "./NodeTypeItem.js";

const TITLE = "Add node";

const searchPlaceholder = (count: number): string => `Search ${count} types`;

export interface AddNodeDialogProps {
    presenter: MenuEditorPresenter.Interface;
    dialog: AddNodeDialogState;
}

/**
 * Picks the type of the node to add; a click adds it and closes the dialog. The
 * The dialog has no close button: Escape and the overlay close it.
 */
export const AddNodeDialog = createReactiveComponent(
    ({ presenter, dialog }: AddNodeDialogProps) => {
        const [search, setSearch] = useState("");
        const { vm } = presenter;
        const query = search.trim().toLowerCase();
        const groups = groupNodeTypes(
            vm.nodeTypes.filter(nodeType => nodeType.label.toLowerCase().includes(query))
        );
        const placeholder = searchPlaceholder(vm.nodeTypes.length);

        return (
            <Dialog
                open={true}
                onOpenChange={open => {
                    if (!open) {
                        presenter.cancelDialog();
                    }
                }}
                size={"lg"}
                showCloseButton={false}
                title={TITLE}
                description={dialog.positionText}
            >
                <Input
                    value={search}
                    placeholder={placeholder}
                    aria-label={placeholder}
                    startIcon={<Icon icon={<SearchIcon />} label={"Search"} />}
                    onChange={(value: string) => setSearch(value)}
                />
                {groups.map(group => (
                    <React.Fragment key={group.label}>
                        <Separator variant={"strong"} labelPosition={"start"}>
                            {group.label}
                        </Separator>
                        <List>
                            {group.types.map(nodeType => (
                                <NodeTypeItem
                                    key={nodeType.type}
                                    presenter={presenter}
                                    dialog={dialog}
                                    nodeType={nodeType}
                                />
                            ))}
                        </List>
                    </React.Fragment>
                ))}
            </Dialog>
        );
    }
);
