import React from "react";
import { useEffect } from "react";
import type { WcpEnvironmentNoticePresenter } from "@webiny/app-admin";
import { Icon } from "@webiny/admin-ui";
import { PopoverPrimitive } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { useSidebar } from "@webiny/admin-ui";
import { ReactComponent as CodeIcon } from "@webiny/icons/code.svg";
import { ReactComponent as InfoIcon } from "@webiny/icons/info.svg";
import { NonProductionPopoverContent } from "./NonProductionPopoverContent.js";
import { useHoverPopover } from "./useHoverPopover.js";

interface NonProductionIndicatorProps {
    notice: WcpEnvironmentNoticePresenter.Notice;
}

export const NonProductionIndicator = ({ notice }: NonProductionIndicatorProps) => {
    const { expanded, setExpanded } = useSidebar();
    const { isOpen, isPinned, close, togglePinned, hoverProps } = useHoverPopover();

    // The popover hangs off the info icon, which is gone once the sidebar collapses.
    useEffect(() => {
        if (!expanded) {
            close();
        }
    }, [expanded, close]);

    const onOpenChange = (next: boolean) => {
        if (!next) {
            close();
        }
    };

    const onPress = (event: React.MouseEvent) => {
        // Radix would close a popover that hovering opened. A press pins it instead.
        event.preventDefault();

        // The collapsed rail has no popover. A press there, by keyboard for example, expands it.
        if (!expanded) {
            setExpanded(true);
            return;
        }
        togglePinned();
    };

    let content = (
        <span
            className={
                "flex shrink-0 items-center justify-center size-md-plus rounded-sm bg-warning-disabled"
            }
        >
            <Icon
                label={notice.label}
                icon={<CodeIcon />}
                size={"xs"}
                className={"fill-neutral-primary"}
            />
        </span>
    );
    let info: React.ReactNode = null;
    if (expanded) {
        content = (
            <Tag
                variant={"warning-light"}
                // The left padding puts the icon where the chip has it, so it stays still on expand.
                className={"pl-xs hover:bg-warning-disabled"}
                content={notice.label}
                icon={<CodeIcon />}
            />
        );
        info = (
            // The arrow points at the anchor.
            <PopoverPrimitive.Anchor asChild>
                <span className={"flex"} {...hoverProps}>
                    <Icon
                        label={"More information"}
                        icon={<InfoIcon />}
                        size={"sm"}
                        color={"neutral-strong"}
                    />
                </span>
            </PopoverPrimitive.Anchor>
        );
    }

    return (
        // Spaced like a sidebar item, but the row itself is not a button and has no hover.
        <li className={"flex px-xs-plus"}>
            <div className={"flex px-sm py-xs-plus"}>
                {/* Not modal: a modal popover turns off pointer events on the page, which the sidebar
                    takes for the mouse leaving it, and it collapses under the open popover. */}
                <PopoverPrimitive open={isOpen} onOpenChange={onOpenChange} modal={false}>
                    {/* The negative margin centres the 20px chip on the rail's 16px icons. */}
                    <PopoverPrimitive.Trigger
                        aria-label={notice.label}
                        onClick={onPress}
                        className={
                            "flex items-center gap-xs -ml-xxs rounded-sm cursor-pointer outline-none focus-visible:ring-lg focus-visible:ring-primary-dimmed"
                        }
                    >
                        {content}
                        {info}
                    </PopoverPrimitive.Trigger>
                    <NonProductionPopoverContent
                        notice={notice}
                        takesFocus={isPinned}
                        {...hoverProps}
                    />
                </PopoverPrimitive>
            </div>
        </li>
    );
};
