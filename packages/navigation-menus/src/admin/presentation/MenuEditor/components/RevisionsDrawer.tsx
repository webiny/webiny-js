import React, { useState } from "react";
import { observer } from "mobx-react-lite";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { Drawer } from "@webiny/admin-ui";
import { DropdownMenu } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { List } from "@webiny/admin-ui";
import { Loader } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { TimeAgo } from "@webiny/admin-ui";
import { useRouter } from "@webiny/app/router.js";
import { ReactComponent as MoreVerticalIcon } from "@webiny/icons/more_vert.svg";
import { Routes } from "~/admin/routes.js";
import type { IMenuEditorPresenter } from "../abstractions.js";
import type { RevisionRow } from "../Revisions/abstractions.js";
import { DisabledWithReason } from "../../components/DisabledWithReason.js";
import { STATUS_STRONG } from "../../statusTag.js";
import { STATUS_TAGS } from "../../statusTag.js";

// Decision 11 (placeholders except the confirm texts, which Decision 11 gives).
const DRAWER_TITLE = "Revisions";
const ACTIONS_LABEL = "Revision actions";
const OPEN_TEXT = "Open";
const ROLLBACK_TEXT = "Roll back to this revision";
const UNPUBLISH_TEXT = "Unpublish";
const DELETE_TEXT = "Delete revision";
const LIVE_TEXT = "Live";
const CURRENT_TEXT = "Current";
const DRAFT_TEXT = "Draft";
const CONFIRM_BODY = "This can't be undone.";
const CONFIRM_ACTION = "Delete revision";

const revisionTitle = (version: number): string => `Revision ${version}`;
const confirmTitle = (version: number): string => `Delete revision ${version}?`;

interface DrawerProps {
    presenter: IMenuEditorPresenter;
}

interface ActionsProps extends DrawerProps {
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

const RevisionActions = ({ presenter, row, onDelete }: ActionsProps) => {
    const { goToRoute } = useRouter();
    const menuId = presenter.vm.menuId;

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
            {row.publishVisible
                ? withReason(
                      row.publishDisabledReason,
                      <DropdownMenu.Item
                          text={ROLLBACK_TEXT}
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

const RevisionItem = ({ presenter, row, onDelete }: ActionsProps) => {
    let by: string | null = null;
    if (row.syncedFrom) {
        by = `${row.syncedFrom} · `;
    } else if (row.savedBy) {
        by = `${row.savedBy} · `;
    }
    const saved = (
        <>
            {by}
            <TimeAgo datetime={row.savedOn} />
        </>
    );

    return (
        <List.Item
            title={
                <>
                    {revisionTitle(row.version)}{" "}
                    <span className={"inline-flex gap-sm"}>
                        {row.isLive ? (
                            <Tag variant={STATUS_TAGS.published.variant} content={LIVE_TEXT} />
                        ) : null}
                        {row.isCurrent ? (
                            <Tag variant={STATUS_STRONG} content={CURRENT_TEXT} />
                        ) : null}
                        {row.isDraft ? (
                            <Tag variant={STATUS_TAGS.draft.variant} content={DRAFT_TEXT} />
                        ) : null}
                    </span>
                </>
            }
            description={saved}
            selected={row.isCurrent}
            actions={<RevisionActions presenter={presenter} row={row} onDelete={onDelete} />}
        />
    );
};

/** The revisions drawer (Decision 11), opened by the toolbar's "Revisions" button. */
export const RevisionsDrawer = observer(({ presenter }: DrawerProps) => {
    const [pending, setPending] = useState<RevisionRow | null>(null);
    const { vm } = presenter.revisions;

    const confirmDelete = async (row: RevisionRow) => {
        setPending(null);
        await presenter.deleteRevision(row.id);
    };

    return (
        <>
            <Drawer
                open={vm.open}
                onOpenChange={open => {
                    if (!open) {
                        presenter.revisions.hide();
                    }
                }}
                title={DRAWER_TITLE}
            >
                {vm.error ? <Alert type={"danger"}>{vm.error}</Alert> : null}
                {vm.loading ? (
                    <Loader />
                ) : (
                    <List>
                        {vm.rows.map(row => (
                            <RevisionItem
                                key={row.id}
                                presenter={presenter}
                                row={row}
                                onDelete={setPending}
                            />
                        ))}
                    </List>
                )}
            </Drawer>
            {pending ? (
                <Dialog
                    open={true}
                    onOpenChange={open => {
                        if (!open) {
                            setPending(null);
                        }
                    }}
                    title={confirmTitle(pending.version)}
                    actions={
                        <>
                            <Dialog.CancelAction />
                            <Button
                                variant={"destructive"}
                                text={CONFIRM_ACTION}
                                onClick={() => void confirmDelete(pending)}
                            />
                        </>
                    }
                >
                    <Text as={"div"}>{CONFIRM_BODY}</Text>
                </Dialog>
            ) : null}
        </>
    );
});
