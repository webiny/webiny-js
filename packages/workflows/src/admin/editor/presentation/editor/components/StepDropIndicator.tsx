import React from "react";
import { cn } from "@webiny/admin-ui";
import type { SortablePresenter } from "@webiny/app-admin/presentation/sortable/index.js";

export interface StepDropIndicatorProps {
    edge: SortablePresenter.Edge;
}

export const StepDropIndicator = (props: StepDropIndicatorProps) => {
    let position = "-top-xxs -translate-y-1/2";
    if (props.edge === "bottom") {
        position = "-bottom-xxs translate-y-1/2";
    }
    return (
        <div
            data-role="drop-indicator"
            data-edge={props.edge}
            aria-hidden="true"
            className={cn("pointer-events-none absolute inset-x-0 z-10", position)}
        >
            <div className="h-[2px] w-full rounded-full bg-primary" />
        </div>
    );
};
