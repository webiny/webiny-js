import React from "react";
import { IconButton } from "@webiny/admin-ui";
import { ReactComponent as DeleteIcon } from "@webiny/icons/delete.svg";
import { ReactComponent as EditIcon } from "@webiny/icons/edit.svg";

export interface SettingsRowActionsProps {
    editLabel: string;
    removeLabel: string;
    editTitle: string;
    removeTitle: string;
    // False hides Edit (a row that cannot be edited can still be removed).
    editable: boolean;
    onEdit(): void;
    onRemove(): void;
}

// Edit and Remove; the click stops here so a row click does not open Edit too.
export const SettingsRowActions = (props: SettingsRowActionsProps) => {
    const onEdit = (event: React.MouseEvent<HTMLButtonElement>) => {
        event.stopPropagation();
        props.onEdit();
    };

    const onRemove = (event: React.MouseEvent<HTMLButtonElement>) => {
        event.stopPropagation();
        props.onRemove();
    };

    let edit: React.ReactNode = null;
    if (props.editable) {
        edit = (
            <IconButton
                variant="ghost"
                size="sm"
                icon={<EditIcon />}
                aria-label={props.editLabel}
                title={props.editTitle}
                onClick={onEdit}
            />
        );
    }

    return (
        <div className="flex items-center justify-end gap-xxs">
            {edit}
            <IconButton
                variant="ghost"
                size="sm"
                icon={<DeleteIcon />}
                aria-label={props.removeLabel}
                title={props.removeTitle}
                onClick={onRemove}
            />
        </div>
    );
};
