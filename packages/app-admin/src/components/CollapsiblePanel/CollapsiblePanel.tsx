import React from "react";
import { cn, IconButton, Text, Tooltip } from "@webiny/admin-ui";
import { ReactComponent as LeftPanelIcon } from "@webiny/icons/left_panel_open.svg";
import { ReactComponent as RightPanelIcon } from "@webiny/icons/right_panel_open.svg";

export interface CollapsiblePanelProps {
    title: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** Which edge of the screen the panel sits on. Sets the border and the collapse icons. */
    side: "left" | "right";
    /** Width when open, in pixels. Leave it out to fill the parent, e.g. inside a split view. */
    width?: number;
    /** Extra controls in the header, before the collapse button. */
    headerActions?: React.ReactNode;
    className?: string;
    children: React.ReactNode;
}

const COLLAPSED_WIDTH = 45;

/**
 * A side panel that collapses to a thin strip with its title written vertically. The width
 * animates between the two, and the panel and the strip cross-fade, so the content beside it
 * slides instead of jumping.
 */
export const CollapsiblePanel = ({
    title,
    open,
    onOpenChange,
    side,
    width,
    headerActions,
    className,
    children
}: CollapsiblePanelProps) => {
    // The icon shows which way the panel will move, so it flips with the side.
    const collapseIcon = side === "left" ? <RightPanelIcon /> : <LeftPanelIcon />;
    const expandIcon = side === "left" ? <LeftPanelIcon /> : <RightPanelIcon />;

    const style: React.CSSProperties = open
        ? width === undefined
            ? { width: "100%" }
            : { width }
        : { width: COLLAPSED_WIDTH };

    return (
        <aside
            aria-label={title}
            className={cn(
                "relative h-full shrink-0 overflow-hidden bg-neutral-base transition-[width] duration-200 ease-in-out",
                side === "left" ? "border-r-sm" : "border-l-sm",
                "border-neutral-dimmed",
                className
            )}
            style={style}
        >
            <div
                className={cn(
                    "flex h-full flex-col transition-opacity duration-150",
                    open ? "opacity-100 delay-75" : "pointer-events-none opacity-0"
                )}
                aria-hidden={!open}
            >
                <div className={"flex shrink-0 items-center justify-between px-md py-sm-extra"}>
                    <Text as="div" size={"sm"} className={"font-semibold text-neutral-primary"}>
                        {title}
                    </Text>
                    <div className={"flex items-center gap-xs"}>
                        {headerActions}
                        <Tooltip
                            content={`Hide ${title.toLowerCase()}`}
                            trigger={
                                <IconButton
                                    variant={"ghost"}
                                    size={"xs"}
                                    icon={collapseIcon}
                                    aria-label={`Hide ${title.toLowerCase()}`}
                                    onClick={() => onOpenChange(false)}
                                />
                            }
                        />
                    </div>
                </div>
                <div className={"min-h-0 flex-1"}>{children}</div>
            </div>
            <div
                className={cn(
                    "absolute inset-0 flex flex-col items-center gap-md pt-md transition-opacity duration-150",
                    open ? "pointer-events-none opacity-0" : "opacity-100 delay-75"
                )}
                aria-hidden={open}
            >
                <IconButton
                    variant={"ghost"}
                    size={"xs"}
                    icon={expandIcon}
                    aria-label={`Show ${title.toLowerCase()}`}
                    onClick={() => onOpenChange(true)}
                />
                <button
                    type={"button"}
                    className={
                        "cursor-pointer text-sm font-semibold text-neutral-strong [writing-mode:vertical-rl]"
                    }
                    onClick={() => onOpenChange(true)}
                    tabIndex={-1}
                >
                    {title}
                </button>
            </div>
        </aside>
    );
};
