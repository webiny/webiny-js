import React from "react";
import { createReactiveComponent, useRouter } from "@webiny/app-admin";
import { Avatar, IconButton, TimeAgo } from "@webiny/admin-ui";
import { ReactComponent as MentionIcon } from "@webiny/icons/alternate_email.svg";
import { ReactComponent as ReplyIcon } from "@webiny/icons/reply.svg";
import { ReactComponent as ReviewIcon } from "@webiny/icons/rate_review.svg";
import { ReactComponent as ApprovedIcon } from "@webiny/icons/check_circle.svg";
import { ReactComponent as RejectedIcon } from "@webiny/icons/cancel.svg";
import { ReactComponent as ArchiveIcon } from "@webiny/icons/archive.svg";
import { ReactComponent as UnarchiveIcon } from "@webiny/icons/unarchive.svg";
import type { NotificationsPresenter } from "../abstractions.js";
import { avatarColor, initials } from "../styles.js";
import type { Notification, NotificationType } from "~/admin/types.js";
import { NotificationTarget } from "../NotificationTarget.js";

interface Props {
    presenter: NotificationsPresenter.Interface;
    notification: Notification;
}

const ACTION_TEXT: Record<NotificationType, string> = {
    mention: "mentioned you on",
    reply: "replied to your comment on",
    reviewRequested: "requested your review on",
    approved: "approved",
    rejected: "rejected"
};

const TYPE_ICON: Record<NotificationType, React.ReactNode> = {
    mention: <MentionIcon />,
    reply: <ReplyIcon />,
    reviewRequested: <ReviewIcon />,
    approved: <ApprovedIcon />,
    rejected: <RejectedIcon />
};

const renderSnippet = (body: string) => {
    return body.split(/(@[^\s]+)/g).map((part, index) =>
        part.startsWith("@") ? (
            <span key={index} className="wby-notif-mention">
                {part}
            </span>
        ) : (
            <React.Fragment key={index}>{part}</React.Fragment>
        )
    );
};

export const NotificationItem = createReactiveComponent(({ presenter, notification }: Props) => {
    const router = useRouter();
    const actorName = notification.actor.displayName || "Someone";
    const target = NotificationTarget.fromLink(notification.link);

    const open = () => {
        void presenter.markRead(notification.id);
        presenter.closePanel();
        if (!target) {
            return;
        }
        target.open(router);
    };

    return (
        <div
            className={
                notification.read ? "wby-notif-item" : "wby-notif-item wby-notif-item--unread"
            }
            onClick={open}
        >
            <Avatar
                size="lg"
                fallback={
                    <Avatar.Fallback
                        style={{ backgroundColor: avatarColor(actorName), color: "#fff" }}
                    >
                        {initials(actorName)}
                    </Avatar.Fallback>
                }
            />
            <div className="wby-notif-item__body">
                <div className="wby-notif-item__text">
                    <span className="wby-notif-item__strong">{actorName}</span>{" "}
                    {ACTION_TEXT[notification.type]}{" "}
                    {notification.title ? (
                        <span className="wby-notif-item__strong">{notification.title}</span>
                    ) : null}
                </div>
                {notification.snippet ? (
                    <div className="wby-notif-item__snippet">
                        {renderSnippet(notification.snippet)}
                    </div>
                ) : null}
                <div className="wby-notif-item__meta">
                    <span className="wby-notif-item__typeicon">{TYPE_ICON[notification.type]}</span>
                    <TimeAgo datetime={notification.createdOn} />
                </div>
            </div>

            {notification.read ? null : <span className="wby-notif-dot" />}
            <span className="wby-notif-archive">
                <IconButton
                    variant="ghost"
                    size="sm"
                    title={notification.archived ? "Move to inbox" : "Archive"}
                    aria-label={notification.archived ? "Move to inbox" : "Archive"}
                    onClick={event => {
                        event.stopPropagation();
                        void presenter.archive(notification.id);
                    }}
                    icon={notification.archived ? <UnarchiveIcon /> : <ArchiveIcon />}
                />
            </span>
        </div>
    );
});
