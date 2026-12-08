import React, { useCallback } from "react";
import { useRef } from "react";
import { cn } from "~/utils.js";
import { cva } from "~/utils.js";
import { useSidebar } from "./SidebarProvider.js";

interface SidebarRootProps extends React.ComponentProps<"div"> {
    side?: "left" | "right";
}

const variants = cva("group peer block border-r-sm border-neutral-dimmed bg-neutral-light", {
    variants: {
        pinned: {
            false: "fixed top-0 z-sidebar "
        }
    }
});

const SidebarRoot = ({ side = "left", className, children, ...props }: SidebarRootProps) => {
    const { state, setExpanded, pinned, expanded } = useSidebar();

    const elementRef = useRef<HTMLDivElement>(null);

    // With this timeout, we prevent the sidebar glitching (quickly opening/closing) during mouse enter/leave events.
    const timeoutRef = useRef<number | null>(null);

    const onMouseEnter = useCallback<React.MouseEventHandler<HTMLDivElement>>(() => {
        // If the sidebar is pinned, we don't want to open the sidebar on mouse enter.
        if (pinned) {
            return;
        }

        if (timeoutRef.current) {
            window.clearTimeout(timeoutRef.current);
            timeoutRef.current = null;
        }

        // Add delay before opening to prevent accidental openings
        timeoutRef.current = window.setTimeout(() => {
            // Only set expanded if it's not already expanded
            if (!expanded) {
                setExpanded(true);
            }
        }, 300);
    }, [pinned, setExpanded, expanded]);

    const onMouseLeave = useCallback<React.MouseEventHandler<HTMLDivElement>>(() => {
        // If the sidebar is pinned, we don't want to close the sidebar on mouse leave.
        if (pinned) {
            return;
        }

        if (timeoutRef.current) {
            window.clearTimeout(timeoutRef.current);
            timeoutRef.current = null;
        }

        // With this timeout, we prevent the sidebar glitching (quickly opening/closing) during mouse enter/leave events.
        timeoutRef.current = window.setTimeout(() => {
            setExpanded(false);
        }, 300);
    }, [pinned, setExpanded]);

    return (
        <div
            onMouseEnter={onMouseEnter}
            onMouseLeave={onMouseLeave}
            ref={elementRef}
            data-state={state}
            data-sidebar={"root"}
            data-side={side}
            className={variants({ pinned })}
        >
            <div
                className={cn(
                    "duration-175 relative h-svh w-sidebar-expanded bg-transparent transition-[width] ease-linear duration-175",
                    "group-data-[side=right]:rotate-180",
                    "group-data-[state=collapsed]:w-sidebar-collapsed"
                )}
            />
            <div
                className={cn(
                    "duration-175 fixed inset-y-0 z-sidebar h-svh w-sidebar-expanded transition-[width] ease-linear md:flex",
                    side === "left" ? "left-0" : "right-0",
                    "group-data-[state=collapsed]:w-sidebar-collapsed group-data-[side=left]:border-r-px group-data-[side=right]:border-l-px",
                    className
                )}
                {...props}
            >
                <div
                    data-sidebar="sidebar"
                    className="flex h-full w-full py-xs flex-col overflow-hidden"
                >
                    {children}
                </div>
            </div>

            <div
                data-sidebar={"extra-hover-area"}
                className={
                    "absolute top-0 left-[theme(spacing.sidebar-collapsed)] h-full w-sm hidden group-data-[state=collapsed]:block"
                }
            />
        </div>
    );
};

export { SidebarRoot, type SidebarRootProps };
