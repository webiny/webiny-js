import React from "react";
import { useRef } from "react";
import type { WcpEnvironmentNoticePresenter } from "@webiny/app-admin";
import { Link } from "@webiny/admin-ui";
import { PopoverPrimitive } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";

interface NonProductionPopoverContentProps {
    notice: WcpEnvironmentNoticePresenter.Notice;
    // Only a press moves the focus into the popover. Hovering must not take it from the page.
    takesFocus: boolean;
    onMouseEnter: () => void;
    onMouseLeave: () => void;
}

export const NonProductionPopoverContent = ({
    notice,
    takesFocus,
    onMouseEnter,
    onMouseLeave
}: NonProductionPopoverContentProps) => {
    const tookFocusRef = useRef(false);

    const onOpenAutoFocus = (event: Event) => {
        tookFocusRef.current = takesFocus;
        if (!takesFocus) {
            event.preventDefault();
        }
    };

    const onCloseAutoFocus = (event: Event) => {
        if (!tookFocusRef.current) {
            event.preventDefault();
        }
    };

    return (
        <PopoverPrimitive.Content
            side={"top"}
            align={"center"}
            arrow={true}
            aria-label={notice.title}
            // The base style hides overflow, which cuts off the arrow.
            className={
                "w-[312px] px-sm-extra py-sm overflow-visible border-sm border-neutral-muted"
            }
            onOpenAutoFocus={onOpenAutoFocus}
            onCloseAutoFocus={onCloseAutoFocus}
            onMouseEnter={onMouseEnter}
            onMouseLeave={onMouseLeave}
        >
            <div className={"flex flex-col gap-xs"}>
                <Text size={"md"} as={"div"} className={"font-semibold text-neutral-primary"}>
                    {notice.title}
                </Text>
                <Text size={"md"} as={"div"} className={"text-neutral-strong"}>
                    {notice.description}
                </Text>
                <Text size={"md"} as={"div"}>
                    <Link
                        to={notice.learnMoreUrl}
                        target={"_blank"}
                        rel={"noopener noreferrer"}
                        variant={"primary"}
                        underline={true}
                    >
                        Learn more
                    </Link>
                </Text>
            </div>
            {/* Shifted by the border width, to cover the border above the arrow and stay centred. */}
            <PopoverPrimitive.Arrow asChild className={"relative left-px -mt-px overflow-visible"}>
                <svg viewBox={"0 0 12 6"}>
                    <path d={"M0 0h12L6 6z"} className={"fill-neutral-base"} />
                    <path
                        d={"M0 0l6 6 6-6"}
                        className={"fill-none stroke-(--border-color-neutral-muted)"}
                    />
                </svg>
            </PopoverPrimitive.Arrow>
        </PopoverPrimitive.Content>
    );
};
