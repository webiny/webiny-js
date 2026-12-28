import React from "react";
import type { WcpEnvironmentNoticePresenter } from "@webiny/app-admin";
import { Icon } from "@webiny/admin-ui";
import { Link } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { Tooltip } from "@webiny/admin-ui";
import { useSidebar } from "@webiny/admin-ui";
import { ReactComponent as CodeIcon } from "@webiny/icons/code.svg";
import { ReactComponent as InfoIcon } from "@webiny/icons/info.svg";

interface NonProductionIndicatorProps {
    notice: WcpEnvironmentNoticePresenter.Notice;
}

export const NonProductionIndicator = ({ notice }: NonProductionIndicatorProps) => {
    const { expanded } = useSidebar();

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
    if (expanded) {
        content = (
            <>
                <Tag
                    variant={"warning-light"}
                    // The left padding puts the icon where the chip has it, so it stays still on expand.
                    className={"pl-xs hover:bg-warning-disabled"}
                    content={notice.label}
                    icon={<CodeIcon />}
                />
                <Tooltip
                    variant={"subtle"}
                    side={"top"}
                    className={"max-w-[312px]"}
                    trigger={
                        // A button, so that the keyboard can focus it, which opens the tooltip.
                        <button
                            type={"button"}
                            aria-label={"More information"}
                            className={
                                "flex rounded-sm cursor-help outline-none focus-visible:ring-lg focus-visible:ring-primary-dimmed"
                            }
                        >
                            <Icon
                                label={"More information"}
                                icon={<InfoIcon />}
                                size={"sm"}
                                color={"neutral-strong"}
                            />
                        </button>
                    }
                    content={
                        <div className={"flex flex-col gap-xs"}>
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
            </>
        );
    }

    return (
        // Spaced like a sidebar item, but the row itself is not a button and has no hover.
        <li className={"flex px-xs-plus"}>
            <div className={"flex px-sm py-xs-plus"}>
                {/* The negative margin centres the 20px chip on the rail's 16px icons. */}
                <div className={"flex items-center gap-xs -ml-xxs"}>{content}</div>
            </div>
        </li>
    );
};
