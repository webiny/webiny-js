import * as React from "react";
import { ReactComponent as LeftPanelIcon } from "@webiny/icons/left_panel_open.svg";
import { ReactComponent as RightPanelIcon } from "@webiny/icons/right_panel_open.svg";
import { cn } from "~/utils.js";
import { makeDecoratable } from "~/utils.js";
import { IconButton } from "~/Button/index.js";
import { Text } from "~/Text/index.js";
import { Separator } from "~/Separator/index.js";

interface CollapsibleSidePanelHeaderProps extends Omit<
    React.HTMLAttributes<HTMLDivElement>,
    "onClick"
> {
    /** The panel's name. */
    label: string;
    /** The side of the page the panel is docked on. Picks the icon. Default `"left"`. */
    side?: "left" | "right";
    /** Shown before the label. Pass the icon the panel's rail shows, so the two read as one. */
    icon?: React.ReactNode;
    onCollapse: () => void;
    /** The button's accessible label. Default: "Collapse {label}". */
    collapseLabel?: string;
}

/**
 * The label, collapse button and rule at the top of a `CollapsibleSidePanel`. Put it 8px below the
 * top of the panel, as the rail's button is: then the label's centre is 20px from the top and the
 * rule 42px, the lines the collapsed panel's `SidePanelRail` uses, and nothing moves up or down when
 * the panel is toggled. The header keeps 8px under its rule, so content can follow it directly.
 *
 * The whole row collapses the panel, as the whole rail opens it; the button is there for the
 * keyboard.
 */
const CollapsibleSidePanelHeaderBase = ({
    label,
    side = "left",
    icon: labelIcon,
    onCollapse,
    collapseLabel,
    className,
    ...props
}: CollapsibleSidePanelHeaderProps) => {
    let icon = <RightPanelIcon />;
    if (side === "right") {
        icon = <LeftPanelIcon />;
    }

    return (
        <div
            onClick={onCollapse}
            className={cn("flex-none cursor-pointer select-none", className)}
            {...props}
        >
            <div className={"flex h-[24px] items-center justify-between gap-xs"}>
                <div className={"flex min-w-0 items-center gap-sm"}>
                    {labelIcon ? (
                        <span
                            className={
                                "flex size-[16px] shrink-0 items-center justify-center fill-neutral-xstrong [&_svg]:size-[16px]"
                            }
                        >
                            {labelIcon}
                        </span>
                    ) : null}
                    <Text
                        as="div"
                        size={"sm"}
                        className={"truncate font-semibold text-neutral-primary"}
                    >
                        {label}
                    </Text>
                </div>
                <IconButton
                    variant={"ghost"}
                    size={"xs"}
                    icon={icon}
                    aria-label={collapseLabel ?? `Collapse ${label}`}
                    title={collapseLabel ?? `Collapse ${label}`}
                    data-role={"collapsible-side-panel-collapse"}
                />
            </div>
            <div className={"mt-sm-plus mb-sm pb-px"}>
                <Separator />
            </div>
        </div>
    );
};

const CollapsibleSidePanelHeader = makeDecoratable(
    "CollapsibleSidePanelHeader",
    CollapsibleSidePanelHeaderBase
);

export { CollapsibleSidePanelHeader, type CollapsibleSidePanelHeaderProps };
