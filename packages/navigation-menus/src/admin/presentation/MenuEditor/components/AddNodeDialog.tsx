import React from "react";
import { useState } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Dialog } from "@webiny/admin-ui";
import { Icon } from "@webiny/admin-ui";
import { Input } from "@webiny/admin-ui";
import { List } from "@webiny/admin-ui";
import { Separator } from "@webiny/admin-ui";
import { ReactComponent as CategoryIcon } from "@webiny/icons/category.svg";
import { ReactComponent as InfoIcon } from "@webiny/icons/info.svg";
import { ReactComponent as SearchIcon } from "@webiny/icons/search.svg";
import { MAX_LIST_NODES } from "~/shared/menuTree.js";
import type { AddNodeDialogState } from "../abstractions.js";
import type { EditorNodeType } from "../abstractions.js";
import type { MenuEditorPresenter } from "../abstractions.js";
import { groupNodeTypes } from "../nodeTypeGroups.js";
import { DisabledWithReason } from "../../components/DisabledWithReason.js";

const TITLE = "Add node";
const TURNED_OFF_TEXT = "Turned off";

const searchPlaceholder = (count: number): string => `Search ${count} types`;

const listLimitText = (count: number): string =>
    `Unavailable: this menu has ${count} of ${MAX_LIST_NODES} list nodes. Remove one to add another.`;

export interface AddNodeDialogProps {
    presenter: MenuEditorPresenter.Interface;
    dialog: AddNodeDialogState;
}

interface NodeTypeItemProps {
    presenter: MenuEditorPresenter.Interface;
    dialog: AddNodeDialogState;
    nodeType: EditorNodeType;
}

const NodeTypeItem = createReactiveComponent(
    ({ presenter, dialog, nodeType }: NodeTypeItemProps) => {
        const { vm } = presenter;
        const icon = (
            <List.Item.Icon label={nodeType.label} icon={nodeType.icon ?? <CategoryIcon />} />
        );

        if (nodeType.expands && vm.listLimitReached) {
            return (
                <List.Item
                    title={nodeType.label}
                    icon={icon}
                    description={listLimitText(vm.listNodeCount)}
                    disabled={true}
                    aria-disabled={true}
                    actions={
                        <DisabledWithReason reason={TURNED_OFF_TEXT}>
                            <Icon label={TURNED_OFF_TEXT} icon={<InfoIcon />} />
                        </DisabledWithReason>
                    }
                />
            );
        }

        const add = (): void => presenter.addNode(nodeType.type, dialog.parentId);
        return (
            <List.Item
                title={nodeType.label}
                icon={icon}
                description={nodeType.description ?? undefined}
                onClick={add}
                onKeyDown={event => {
                    if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        add();
                    }
                }}
            />
        );
    }
);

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
