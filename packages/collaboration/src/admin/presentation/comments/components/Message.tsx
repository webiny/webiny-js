import React, { useState } from "react";
import { Avatar } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { DropdownMenu } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { TimeAgo } from "@webiny/admin-ui";
import { cn } from "@webiny/admin-ui";
import { ReactComponent as MoreHorizIcon } from "@webiny/icons/more_horiz.svg";
import { ReactComponent as DeleteIcon } from "@webiny/icons/delete.svg";
import { ReactComponent as EditIcon } from "@webiny/icons/edit.svg";
import type { CommentsPresenter } from "../abstractions.js";
import { avatarColor } from "./avatar.js";
import { initials } from "./avatar.js";
import { replyInputClassName } from "./replyInputClassName.js";
import { AutoTextarea } from "./AutoTextarea.js";
import type { CollabMessage } from "~/admin/types.js";

const renderBody = (body: string, names: string[]) => {
    const known = [...names].filter(Boolean).sort((a, b) => b.length - a.length);
    const parts: React.ReactNode[] = [];
    let buffer = "";
    let key = 0;
    let i = 0;

    const flush = () => {
        if (buffer) {
            parts.push(<React.Fragment key={key++}>{buffer}</React.Fragment>);
            buffer = "";
        }
    };

    while (i < body.length) {
        if (body[i] === "@") {
            const rest = body.slice(i + 1);
            const name = known.find(candidate => rest.startsWith(candidate));
            const token = name ?? rest.match(/^[^\s]+/)?.[0];
            if (token) {
                flush();
                parts.push(
                    <span key={key++} className="font-semibold text-accent-primary">
                        @{token}
                    </span>
                );
                i += 1 + token.length;
                continue;
            }
        }
        buffer += body[i];
        i++;
    }

    flush();
    return parts;
};

interface MessageProps {
    presenter: CommentsPresenter.Interface;
    threadId: string;
    message: CollabMessage;
    nested: boolean;
    canManage: boolean;
    mentionNames: string[];
}

export const Message = ({
    presenter,
    threadId,
    message,
    nested,
    canManage,
    mentionNames
}: MessageProps) => {
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState(message.body);
    const [busy, setBusy] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);

    const rootClassName = cn(
        "group/msg flex gap-sm-plus",
        nested && "ml-sm-extra border-l-md border-neutral-dimmed pl-sm-plus"
    );

    // Owners see the actions menu in place of the timestamp while hovering or while it is open.
    const timeClassName = cn(
        "text-sm whitespace-nowrap text-neutral-muted",
        canManage && !editing && "group-hover/msg:hidden",
        menuOpen && "hidden"
    );
    const menuAnchorClassName = cn(
        "relative hidden items-center group-hover/msg:flex",
        menuOpen && "flex"
    );

    const startEdit = () => {
        setDraft(message.body);
        setEditing(true);
    };

    const saveEdit = async () => {
        if (!draft.trim() || busy) {
            return;
        }
        setBusy(true);
        try {
            await presenter.submitMessageEdit(threadId, message.id, draft);
            setEditing(false);
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className={rootClassName}>
            <Avatar
                size="sm"
                fallback={
                    <Avatar.Fallback
                        className="text-neutral-light"
                        style={{ backgroundColor: avatarColor(message.createdBy.displayName) }}
                    >
                        {initials(message.createdBy.displayName)}
                    </Avatar.Fallback>
                }
            />
            <div className="min-w-0 flex-1">
                <div className="flex min-h-lg items-center gap-xs-plus">
                    <span className="text-sm font-semibold">{message.createdBy.displayName}</span>
                    <span className="ml-auto flex items-center gap-xs pl-sm">
                        <TimeAgo
                            className={timeClassName}
                            datetime={message.createdOn}
                            title={new Date(message.createdOn).toLocaleString()}
                        />
                        {canManage && !editing ? (
                            <span className={menuAnchorClassName}>
                                <DropdownMenu
                                    open={menuOpen}
                                    onOpenChange={setMenuOpen}
                                    trigger={
                                        <IconButton
                                            variant="ghost"
                                            size="xs"
                                            icon={<MoreHorizIcon />}
                                            title="More"
                                            aria-label="More actions"
                                        />
                                    }
                                >
                                    <DropdownMenu.Item
                                        icon={<EditIcon />}
                                        text="Edit"
                                        onClick={startEdit}
                                    />
                                    <DropdownMenu.Item
                                        variant="destructive"
                                        icon={<DeleteIcon />}
                                        text="Delete"
                                        onClick={() =>
                                            void presenter.deleteMessage(threadId, message.id)
                                        }
                                    />
                                </DropdownMenu>
                            </span>
                        ) : null}
                    </span>
                </div>
                {editing ? (
                    <div className="mt-xs flex flex-col gap-xs-plus">
                        <AutoTextarea
                            className={replyInputClassName}
                            value={draft}
                            autoFocus
                            maxHeight={200}
                            onChange={setDraft}
                            onKeyDown={event => {
                                event.stopPropagation();
                                if (event.key === "Enter" && !event.shiftKey) {
                                    event.preventDefault();
                                    void saveEdit();
                                }
                                if (event.key === "Escape") {
                                    setEditing(false);
                                }
                            }}
                        />
                        <div className="flex justify-end gap-xs-plus">
                            <Button
                                variant="ghost"
                                size="sm"
                                text="Cancel"
                                onClick={() => setEditing(false)}
                                disabled={busy}
                            />
                            <Button
                                variant="primary"
                                size="sm"
                                text="Save"
                                onClick={saveEdit}
                                disabled={busy || !draft.trim()}
                            />
                        </div>
                    </div>
                ) : (
                    <div className="mt-xxs text-md wrap-anywhere text-neutral-strong">
                        {renderBody(message.body, mentionNames)}
                    </div>
                )}
            </div>
        </div>
    );
};
