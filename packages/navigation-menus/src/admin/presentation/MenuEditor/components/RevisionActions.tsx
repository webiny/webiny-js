import React from "react";
import { DropdownMenu } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { useRouter } from "@webiny/app/router.js";
import { ReactComponent as MoreVerticalIcon } from "@webiny/icons/more_vert.svg";
import { Routes } from "~/admin/routes.js";
import type { MenuEditorPresenter } from "../abstractions.js";
import type { RevisionRow } from "../Revisions/abstractions.js";
import { DisabledWithReason } from "../../components/DisabledWithReason.js";

const ACTIONS_LABEL = "Revision actions";
const OPEN_TEXT = "Open";
const PUBLISH_TEXT = "Publish this revision";
const ROLLBACK_TEXT = "Roll back to this revision";
const UNPUBLISH_TEXT = "Unpublish";
const DELETE_TEXT = "Delete revision";

export interface RevisionActionsProps {
    presenter: MenuEditorPresenter.Interface;
    row: RevisionRow;
    onDelete: (row: RevisionRow) => void;
}

const withReason = (reason: string | null, item: React.ReactElement, key: string) =>
    reason ? (
        <DisabledWithReason key={key} reason={reason}>
            {item}
        </DisabledWithReason>
    ) : (
        React.cloneElement(item, { key })
    );

export const RevisionActions = ({ presenter, row, onDelete }: RevisionActionsProps) => {
    const { goToRoute } = useRouter();
    const menuId = presenter.vm.menuId;

    let publishText = ROLLBACK_TEXT;
    if (row.publishAction === "publish") {
        publishText = PUBLISH_TEXT;
    }

    // The latest revision opens without `revision`; the leave guard asks when dirty.
    const open = () =>
        goToRoute(Routes.Editor, row.isLatest ? { menuId } : { menuId, revision: row.id });

    return (
        <DropdownMenu
            align={"end"}
            trigger={
                <IconButton
                    icon={<MoreVerticalIcon />}
                    variant={"ghost"}
                    size={"sm"}
                    aria-label={ACTIONS_LABEL}
                />
            }
        >
            <DropdownMenu.Item text={OPEN_TEXT} onClick={open} />
            {row.publishAction
                ? withReason(
                      row.publishDisabledReason,
                      <DropdownMenu.Item
                          text={publishText}
                          disabled={row.publishDisabledReason !== null}
                          onClick={() => void presenter.publishRevision(row.id, row.version)}
                      />,
                      "publish"
                  )
                : null}
            {row.unpublishVisible
                ? withReason(
                      row.unpublishDisabledReason,
                      <DropdownMenu.Item
                          text={UNPUBLISH_TEXT}
                          disabled={row.unpublishDisabledReason !== null}
                          onClick={() => void presenter.unpublish()}
                      />,
                      "unpublish"
                  )
                : null}
            <DropdownMenu.Separator />
            {withReason(
                row.deleteDisabledReason,
                <DropdownMenu.Item
                    text={DELETE_TEXT}
                    variant={"destructive"}
                    disabled={row.deleteDisabledReason !== null}
                    onClick={() => onDelete(row)}
                />,
                "delete"
            )}
        </DropdownMenu>
    );
};
