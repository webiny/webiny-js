import React from "react";
import { cn } from "@webiny/admin-ui";
import { makeDecoratable } from "@webiny/react-composition";

interface ContentEntryFormContentProps extends React.HTMLAttributes<HTMLDivElement> {
    width?: string;
    /**
     * A notice about the entry, shown above the form at the form's width.
     *
     * Decorators of this component wrap what they render around the form (the live preview puts
     * it in a split pane), so a notice passed here stays with the form wherever they put it. A
     * notice component that has nothing to say returns `null`, and the slot then takes no space.
     */
    notice?: React.ReactNode;
}

export const ContentEntryFormContent = makeDecoratable(
    "Content",
    ({ children, className, width, notice, ...props }: ContentEntryFormContentProps) => {
        // A column, so `width` is the cross axis: `max-w-full` keeps a wide form inside a narrow pane.
        return (
            <div
                className={cn("flex flex-col items-center gap-md px-lg pt-xl", className)}
                {...props}
            >
                <div className={"max-w-full empty:hidden"} style={{ width }}>
                    {notice}
                </div>
                <div className={"max-w-full bg-neutral-base rounded-lg p-lg"} style={{ width }}>
                    {children}
                </div>
            </div>
        );
    }
);
