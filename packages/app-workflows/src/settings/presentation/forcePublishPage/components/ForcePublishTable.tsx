import React, { useMemo } from "react";
import { Avatar } from "@webiny/admin-ui";
import { DataTable } from "@webiny/admin-ui";
import { FormComponentDescription } from "@webiny/admin-ui";
import { FormComponentNote } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { DataTableColumns } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import { ReactComponent as DeleteIcon } from "@webiny/icons/delete.svg";
import { ReactComponent as EditIcon } from "@webiny/icons/edit.svg";
import { ReactComponent as PersonIcon } from "@webiny/icons/person.svg";
import { ReactComponent as PersonOffIcon } from "@webiny/icons/person_off.svg";
import type { ForcePublishPagePresenter } from "../abstractions.js";
import type { ForcePublishRowVm } from "../abstractions.js";
import { FORCE_PUBLISH_COLUMN_APP } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_COLUMN_TARGETS } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_COLUMN_USER } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_EDIT_TITLE } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_REMOVE_TITLE } from "../forcePublishCopy.js";

export interface ForcePublishTableProps {
    presenter: ForcePublishPagePresenter.Interface;
}

interface ForcePublishCellProps {
    row: ForcePublishRowVm;
}

interface ForcePublishRowActionsProps {
    row: ForcePublishRowVm;
    presenter: ForcePublishPagePresenter.Interface;
}

// The user's avatar: initials of a found user; person_off for a deleted one; person otherwise.
const ForcePublishUserAvatar = ({ row }: ForcePublishCellProps) => {
    if (row.muted) {
        return (
            <Avatar
                aria-hidden={true}
                variant="subtle"
                fallback={
                    <Avatar.Fallback>
                        <PersonOffIcon data-icon="person_off" />
                    </Avatar.Fallback>
                }
            />
        );
    }

    if (row.initials === null) {
        return (
            <Avatar
                aria-hidden={true}
                variant="subtle"
                fallback={
                    <Avatar.Fallback>
                        <PersonIcon data-icon="person" />
                    </Avatar.Fallback>
                }
            />
        );
    }

    return (
        <Avatar
            aria-hidden={true}
            variant="subtle"
            fallback={<Avatar.Fallback>{row.initials}</Avatar.Fallback>}
        />
    );
};

const ForcePublishUserCell = ({ row }: ForcePublishCellProps) => {
    let subLine: React.ReactNode = null;
    if (row.subLine !== null) {
        subLine = <FormComponentNote className="mt-0" text={row.subLine} />;
    }

    let label: React.ReactNode = <Text>{row.label}</Text>;
    if (row.muted) {
        label = <FormComponentDescription className="mb-0" text={<Text>{row.label}</Text>} />;
    }

    return (
        <div data-user-id={row.userId} className="flex items-center gap-sm">
            <ForcePublishUserAvatar row={row} />
            <div className="flex flex-col min-w-0">
                {label}
                {subLine}
            </div>
        </div>
    );
};

// Edit (only for a row of a registered app) and Remove.
const ForcePublishRowActions = ({ row, presenter }: ForcePublishRowActionsProps) => {
    let edit: React.ReactNode = null;
    if (row.editable) {
        edit = (
            <IconButton
                variant="ghost"
                size="sm"
                icon={<EditIcon />}
                aria-label={row.editLabel}
                title={FORCE_PUBLISH_EDIT_TITLE}
                onClick={() => presenter.openEdit(row.userId, row.app)}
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
                aria-label={row.removeLabel}
                title={FORCE_PUBLISH_REMOVE_TITLE}
                onClick={() => presenter.openRemove(row.userId, row.app)}
            />
        </div>
    );
};

// One row per user and app, in the order of the stored list.
export const ForcePublishTable = createReactiveComponent((props: ForcePublishTableProps) => {
    const { presenter } = props;
    const vm = presenter.vm;

    const columns = useMemo(() => {
        const result: DataTableColumns<ForcePublishRowVm> = {
            label: {
                header: FORCE_PUBLISH_COLUMN_USER,
                cell: row => <ForcePublishUserCell row={row} />,
                enableSorting: false,
                enableHiding: false,
                size: 280
            },
            appLabel: {
                header: FORCE_PUBLISH_COLUMN_APP,
                cell: row => <Text>{row.appLabel}</Text>,
                enableSorting: false,
                size: 240
            },
            targetsLabel: {
                header: FORCE_PUBLISH_COLUMN_TARGETS,
                cell: row => <Text>{row.targetsLabel}</Text>,
                enableSorting: false,
                size: 400
            },
            id: {
                header: "",
                cell: row => <ForcePublishRowActions row={row} presenter={presenter} />,
                enableSorting: false,
                enableHiding: false,
                enableResizing: false,
                truncate: false,
                size: 96
            }
        };
        return result;
    }, [presenter]);

    return (
        <div data-testid="force-publish-table">
            <DataTable columns={columns} data={vm.rows} />
        </div>
    );
});
