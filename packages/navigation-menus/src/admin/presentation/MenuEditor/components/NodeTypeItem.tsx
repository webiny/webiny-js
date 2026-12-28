import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Icon } from "@webiny/admin-ui";
import { List } from "@webiny/admin-ui";
import { ReactComponent as CategoryIcon } from "@webiny/icons/category.svg";
import { ReactComponent as InfoIcon } from "@webiny/icons/info.svg";
import { ListLimitReachedText } from "~/admin/presentation/MenuEditor/AddNodeDialog/ListLimitReachedText.js";
import type { AddNodeDialogState } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { EditorNodeType } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import { DisabledWithReason } from "~/admin/presentation/components/DisabledWithReason.js";

const TURNED_OFF_TEXT = "Turned off";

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
                    description={ListLimitReachedText.of(vm.listNodeCount)}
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
