import React from "react";
import { cn } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import type { SidePanelProps } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { ContentEntryEditorConfig } from "@webiny/app-headless-cms/exports/admin/cms/entry/editor.js";
import { ReactComponent as BackIcon } from "@webiny/icons/chevron_left.svg";

const { Sidebar } = ContentEntryEditorConfig;

/**
 * The AI chats panel's frame in the entry editor's sidebar, which draws the panel's header. The
 * chat's buttons go in that header through `Sidebar.PanelActions`, as the comments panel's do.
 * An open chat adds a row with the back button and the chat's title; the chat list needs none,
 * since the sidebar's header already names the panel.
 */
export const SidebarChatFrame = ({
    title,
    onBack,
    backLabel = "Back",
    headerEnd,
    headerExtra,
    className,
    children
}: SidePanelProps) => {
    let titleRow: React.ReactNode = null;
    if (onBack) {
        titleRow = (
            <div className={"flex shrink-0 items-center gap-xs px-md pb-sm"}>
                <IconButton
                    variant={"ghost"}
                    size={"sm"}
                    icon={<BackIcon />}
                    aria-label={backLabel}
                    onClick={onBack}
                    className={"-ml-xs"}
                />
                <Text
                    as={"div"}
                    size={"sm"}
                    className={"min-w-0 flex-1 truncate font-semibold text-neutral-primary"}
                >
                    {title}
                </Text>
            </div>
        );
    }

    return (
        <div className={cn("flex h-full min-h-0 flex-col bg-neutral-base", className)}>
            <Sidebar.PanelActions>{headerEnd}</Sidebar.PanelActions>
            {titleRow}
            {headerExtra ? <div className={"shrink-0 px-md pb-sm"}>{headerExtra}</div> : null}
            <div className={"flex min-h-0 flex-1 flex-col border-t-sm border-neutral-dimmed"}>
                {children}
            </div>
        </div>
    );
};
