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
    /** Shows a dot on the button's corner when above `0`. `0` and `null` show none. */
    badge?: number | null;
    /**
     * Why the button cannot be used yet. The button is greyed out, shows no badge, and this is its
     * tooltip instead of the label.
     */
    disabled?: string | null;
    onClick: () => void;
}

/** A button on the entry editor's sidebar rail. */
export const RailButton = ({
    icon,
    label,
    active = false,
    badge,
    disabled,
    onClick
}: RailButtonProps) => {
    const button = (
        <span className={"relative inline-flex"}>
            <IconButton
                variant={"ghost"}
                size={"md"}
                icon={icon}
                aria-label={label}
                aria-pressed={active}
                disabled={!!disabled}
                onClick={onClick}
                className={cn(active && "bg-neutral-dimmed")}
                data-role={"sidebar-rail-button"}
            />
            {badge && !disabled ? (
                // A dot, not the count: the count shows in the panel, and a number here is as big
                // as the icon it sits on. The ring in the rail's colour keeps it apart from the icon.
                <span
                    aria-hidden={true}
                    className={cn(
                        "pointer-events-none absolute top-[6px] right-[6px] size-[8px] rounded-full",
                        "bg-primary ring-2 ring-neutral-base"
                    )}
                />
            ) : null}
        </span>
    );
    return <Tooltip content={disabled || label} side={"left"} trigger={button} />;
};
