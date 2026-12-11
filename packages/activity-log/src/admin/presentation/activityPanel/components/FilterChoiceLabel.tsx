import React from "react";
import type { ActivityPanelPresenter } from "../abstractions.js";
import { RevisionStatusTag } from "./RevisionStatusTag.js";

interface FilterChoiceLabelProps {
    choice: ActivityPanelPresenter.FilterChoice;
}

/** A choice's name, its revision's status where known, and how many rows it holds. */
export const FilterChoiceLabel = ({ choice }: FilterChoiceLabelProps) => {
    let status: React.ReactNode = null;

    if (choice.status) {
        status = <RevisionStatusTag status={choice.status} />;
    }

    return (
        <span className={"flex min-w-0 items-center gap-xs-plus"}>
            <span className={"min-w-0 flex-1 truncate text-md"}>{choice.label}</span>
            {status}
            <span className={"shrink-0 text-sm text-neutral-muted"}>{choice.rowsLabel}</span>
        </span>
    );
};
