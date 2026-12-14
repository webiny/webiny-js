import * as React from "react";
import { ReactComponent as Check } from "@webiny/icons/check.svg";
import { Select as SelectPrimitives } from "radix-ui";
import { cn } from "~/utils.js";

interface SelectItemProps extends SelectPrimitives.SelectItemProps {
    /** Rendered before the label, outside `ItemText` so Radix does not mirror it into the trigger. */
    icon?: React.ReactElement;
}

const SelectItem = ({ className, children, icon, ...props }: SelectItemProps) => {
    const text = <SelectPrimitives.ItemText>{children}</SelectPrimitives.ItemText>;
    let content = text;

    if (icon) {
        content = (
            <span className={"flex items-center gap-sm-extra"}>
                {icon}
                {text}
            </span>
        );
    }

    return (
        <SelectPrimitives.Item
            className={cn(
                [
                    "flex items-center justify-between gap-sm-extra cursor-default select-none rounded-sm p-sm mx-sm text-md outline-none",
                    "bg-neutral-base text-neutral-primary fill-neutral-xstrong",
                    "focus:bg-neutral-dimmed",
                    "data-disabled:text-neutral-disabled data-disabled:cursor-not-allowed",
                    "data-[state=checked]:font-semibold"
                ],
                className
            )}
            {...props}
        >
            {content}
            <SelectPrimitives.ItemIndicator>
                <Check className="h-md w-h-md" />
            </SelectPrimitives.ItemIndicator>
        </SelectPrimitives.Item>
    );
};

export { SelectItem, type SelectItemProps };
