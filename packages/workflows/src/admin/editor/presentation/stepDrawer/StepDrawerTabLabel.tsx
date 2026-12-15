import React from "react";
import { Tag } from "@webiny/admin-ui";
import { STEP_DRAWER_MESSAGES } from "./stepDrawerMessages.js";

export interface StepDrawerTabLabelProps {
    label: string;
    errorCount: number;
}

export const StepDrawerTabLabel = ({ label, errorCount }: StepDrawerTabLabelProps) => {
    if (errorCount === 0) {
        return <>{label}</>;
    }

    return (
        <span className={"inline-flex items-center gap-xs"}>
            <span aria-hidden={"true"} className={"inline-flex items-center gap-xs"}>
                {label}
                <span data-role={"step-tab-error-count"}>
                    <Tag variant={"destructive-light"} content={String(errorCount)} />
                </span>
            </span>
            <span className={"sr-only"}>
                {label}
                {STEP_DRAWER_MESSAGES.tabErrorCount(errorCount)}
            </span>
        </span>
    );
};
