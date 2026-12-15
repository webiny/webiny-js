import React from "react";
import { useState } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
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
import type { MenuEditorPresenter } from "../abstractions.js";
import type { RevisionRow } from "../Revisions/abstractions.js";
import { DisabledWithReason } from "../../components/DisabledWithReason.js";
import { CURRENT_REVISION_VARIANT } from "../../statusTag.js";

const DRAWER_TITLE = "Revisions";
const ACTIONS_LABEL = "Revision actions";
const OPEN_TEXT = "Open";
const PUBLISH_TEXT = "Publish this revision";
const ROLLBACK_TEXT = "Roll back to this revision";
const UNPUBLISH_TEXT = "Unpublish";
const DELETE_TEXT = "Delete revision";
const CURRENT_TEXT = "Current";
const CONFIRM_BODY = "This can't be undone.";
const CONFIRM_ACTION = "Delete revision";

const revisionTitle = (version: number): string => `Revision ${version}`;
const confirmTitle = (version: number): string => `Delete revision ${version}?`;

interface DrawerProps {
    presenter: MenuEditorPresenter.Interface;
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
                        <Tag variant={row.statusTag.variant} content={row.statusTag.text} />
                        {row.isCurrent ? (
                            <Tag variant={CURRENT_REVISION_VARIANT} content={CURRENT_TEXT} />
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

export const RevisionsDrawer = createReactiveComponent(({ presenter }: DrawerProps) => {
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
