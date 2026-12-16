import React from "react";
import { cn } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { Tooltip } from "@webiny/admin-ui";

export interface RailButtonProps {
    icon: React.ReactElement;
    /** The tooltip and the accessible label. */
    label: string;
    /** Drawn pressed: the panel is open, or what the button opens is showing. */
    active?: boolean;
    /** A count in a dot on the button's corner. `0` and `null` show none. */
    badge?: number | null;
    onClick: () => void;
}

/** A button on the entry editor's sidebar rail. */
export const RailButton = ({ icon, label, active = false, badge, onClick }: RailButtonProps) => {
    const button = (
        <span className={"relative inline-flex"}>
            <IconButton
                variant={"ghost"}
                size={"md"}
                icon={icon}
                aria-label={label}
                aria-pressed={active}
                onClick={onClick}
                className={cn(active && "bg-neutral-dimmed")}
                data-role={"sidebar-rail-button"}
            />
            {badge ? (
                // Inside the button, on the icon's top right corner. The ring in the rail's colour
                // keeps it apart from the icon under it.
                <span
                    aria-hidden={true}
                    className={cn(
                        "pointer-events-none absolute top-[1px] right-[1px] flex h-[14px] min-w-[14px]",
                        "items-center justify-center rounded-full bg-primary px-[3px]",
                        "ring-2 ring-neutral-base",
                        "text-[10px] font-semibold leading-none tabular-nums text-neutral-light"
                    )}
                >
                    {badge > 99 ? "99+" : badge}
                </span>
            ) : null}
        </span>
    );
    return <Tooltip content={label} side={"left"} trigger={button} />;
};
