import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Icon } from "@webiny/admin-ui";
import { List } from "@webiny/admin-ui";
import { ReactComponent as CategoryIcon } from "@webiny/icons/category.svg";
import { ReactComponent as InfoIcon } from "@webiny/icons/info.svg";
import { MAX_LIST_NODES } from "~/shared/menuTree.js";
import type { AddNodeDialogState } from "../abstractions.js";
import type { EditorNodeType } from "../abstractions.js";
import type { MenuEditorPresenter } from "../abstractions.js";
import { DisabledWithReason } from "../../components/DisabledWithReason.js";

const TURNED_OFF_TEXT = "Turned off";

const listLimitText = (count: number): string =>
    `Unavailable: this menu has ${count} of ${MAX_LIST_NODES} list nodes. Remove one to add another.`;

interface NodeTypeItemProps {
    presenter: MenuEditorPresenter.Interface;
    dialog: AddNodeDialogState;
    nodeType: EditorNodeType;
}

export const NodeTypeItem = createReactiveComponent(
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
