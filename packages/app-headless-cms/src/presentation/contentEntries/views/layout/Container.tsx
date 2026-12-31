import React from "react";
import { cn } from "@webiny/admin-ui";
import { BannerBar } from "@webiny/app-admin";
import { MAKE_ROOM_FOR_BANNER } from "@webiny/app-admin";

// Covers the layout's banner bar too, so it has one of its own.
const FULL_SCREEN_CLASSES = [
    "bg-neutral-light",
    "fixed z-overlay top-0 left-0",
    "w-full h-screen",
    MAKE_ROOM_FOR_BANNER
];

// Rendered inside the admin layout, below its header, so the navigation stays visible.
const IN_LAYOUT_CLASSES = ["bg-neutral-light", "flex flex-col", "w-full h-main-content"];

export interface ContainerProps extends React.HTMLAttributes<HTMLDivElement> {
    /** Covers the whole admin (the regular entry editor). When false, renders inside the admin layout. */
    fullScreen?: boolean;
}

export const Container = ({ children, className, fullScreen = true, ...props }: ContainerProps) => {
    let classes = IN_LAYOUT_CLASSES;
    if (fullScreen) {
        classes = FULL_SCREEN_CLASSES;
    }

    return (
        <div className={"[&_#cms-content-details-tabs>[role=tablist]]:hidden"}>
            <div className={cn(classes, className)} {...props}>
                {fullScreen ? <BannerBar /> : null}
                {children}
            </div>
        </div>
    );
};
