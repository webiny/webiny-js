import React from "react";
import { useEffect } from "react";
import { useState } from "react";
import type { WcpEnvironmentNoticePresenter } from "@webiny/app-admin";
import { Icon } from "@webiny/admin-ui";
import { Link } from "@webiny/admin-ui";
import { Popover } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { useSidebar } from "@webiny/admin-ui";
import { ReactComponent as BuildIcon } from "@webiny/icons/build.svg";
import { ReactComponent as InfoIcon } from "@webiny/icons/info.svg";

interface NonProductionIndicatorProps {
    notice: WcpEnvironmentNoticePresenter.Notice;
}

export const NonProductionIndicator = ({ notice }: NonProductionIndicatorProps) => {
    const { expanded, setExpanded } = useSidebar();
    const [open, setOpen] = useState(false);

    // The popover hangs off the full row, which is gone once the sidebar collapses.
    useEffect(() => {
        if (!expanded) {
            setOpen(false);
        }
    }, [expanded]);

    const onOpenChange = (next: boolean) => {
        // The collapsed rail has no popover. A press there, by keyboard for example, expands it.
        if (!expanded) {
            setExpanded(true);
            return;
        }
        setOpen(next);
    };

    let content = (
        <span
            className={
                "flex shrink-0 items-center justify-center size-md-plus rounded-sm bg-warning-disabled"
            }
        >
            <Icon
                label={notice.label}
                icon={<BuildIcon />}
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
                icon={<BuildIcon />}
            />
        );
        info = (
            <Icon
                label={"More information"}
                icon={<InfoIcon />}
                size={"sm"}
                color={"neutral-strong"}
            />
        );
    }

    return (
        // Spaced like a sidebar item, but the row itself is not a button and has no hover.
        <li className={"flex px-xs-plus"}>
            <div className={"flex px-sm py-xs-plus"}>
                {/* Not modal: a modal popover turns off pointer events on the page, which the sidebar
                    takes for the mouse leaving it, and it collapses under the open popover. */}
                <Popover
                    open={open}
                    onOpenChange={onOpenChange}
                    modal={false}
                    side={"top"}
                    align={"start"}
                    trigger={
                        // The negative margin centres the 20px chip on the rail's 16px icons.
                        <button
                            type={"button"}
                            aria-label={notice.label}
                            className={
                                "flex items-center gap-xs -ml-xxs rounded-sm cursor-pointer outline-none focus-visible:ring-lg focus-visible:ring-primary-dimmed"
                            }
                        >
                            {content}
                            {info}
                        </button>
                    }
                    content={
                        <div className={"flex flex-col gap-xs w-[288px]"}>
                            <Text
                                size={"md"}
                                as={"div"}
                                className={"font-semibold text-neutral-primary"}
                            >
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
                    }
                />
            </div>
        </li>
    );
};
