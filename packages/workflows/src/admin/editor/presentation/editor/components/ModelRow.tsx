import React from "react";
import { DropdownMenu } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { Icon } from "@webiny/admin-ui";
import { List } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { ReactComponent as MoreVerticalIcon } from "@webiny/icons/more_vert.svg";
import { ReactComponent as AddIcon } from "@webiny/icons/add.svg";
import { ReactComponent as DeleteIcon } from "@webiny/icons/delete.svg";
import { ReactComponent as AccountTreeIcon } from "@webiny/icons/account_tree.svg";
import type { ModelRowVm } from "~/admin/editor/presentation/modelPanel/abstractions.js";

interface ModelRowProps {
    row: ModelRowVm;
    icon: React.ReactNode;
    onSelect(modelId: string): void;
    onCreateWorkflow(modelId: string): void;
    onDeleteWorkflow(modelId: string): void;
}

export const ModelRow = ({
    row,
    icon,
    onSelect,
    onCreateWorkflow,
    onDeleteWorkflow
}: ModelRowProps) => {
    let ariaCurrent: "true" | undefined = undefined;
    if (row.active) {
        ariaCurrent = "true";
    }

    const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
        if (event.target !== event.currentTarget) {
            return;
        }
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onSelect(row.modelId);
        }
    };

    let boundIndicator: React.ReactNode = null;
    if (row.bound) {
        boundIndicator = <Icon icon={<AccountTreeIcon />} label="Has a workflow" size="sm" />;
    }

    let unsavedTag: React.ReactNode = null;
    if (row.unsaved) {
        unsavedTag = <Tag variant="warning" content="Unsaved" aria-label="Unsaved changes" />;
    }

    let menuItem: React.ReactNode = (
        <DropdownMenu.Item
            icon={<AddIcon />}
            text="Create workflow"
            onClick={() => onCreateWorkflow(row.modelId)}
        />
    );
    if (row.bound) {
        menuItem = (
            <DropdownMenu.Item
                icon={<DeleteIcon />}
                text="Delete workflow"
                onClick={() => onDeleteWorkflow(row.modelId)}
            />
        );
    }

    const actions = (
        <>
            {boundIndicator}
            {unsavedTag}
            <DropdownMenu
                align="end"
                side="bottom"
                trigger={
                    <IconButton
                        variant="ghost"
                        disabled={row.actionsDisabled}
                        aria-label={`Actions for ${row.name}`}
                        title={`Actions for ${row.name}`}
                        icon={<MoreVerticalIcon />}
                    />
                }
            >
                {menuItem}
            </DropdownMenu>
        </>
    );

    return (
        <List.Item
            role="button"
            data-testid={`model-row-${row.modelId}`}
            aria-current={ariaCurrent}
            selected={row.active}
            sidePadding="lg"
            icon={icon}
            title={row.name}
            description={row.subLine}
            actions={actions}
            onClick={() => onSelect(row.modelId)}
            onKeyDown={handleKeyDown}
        />
    );
};
