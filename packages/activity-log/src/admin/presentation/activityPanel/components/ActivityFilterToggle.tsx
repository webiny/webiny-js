import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { cn } from "@webiny/admin-ui";
import { ReactComponent as FilterIcon } from "@webiny/icons/filter_list.svg";
import type { ActivityPanelPresenter } from "../abstractions.js";

interface ActivityFilterToggleProps {
    presenter: ActivityPanelPresenter.Interface;
}

/**
 * Opens the filter bar, and is the one thing that says a filter is set while the bar is shut: it
 * carries the count, so a reader who closes the bar still sees the timeline is narrowed.
 */
export const ActivityFilterToggle = createReactiveComponent(
    ({ presenter }: ActivityFilterToggleProps) => {
        const { filterBar } = presenter.vm;
        const highlighted = filterBar.open || filterBar.count > 0;
        let text: string | undefined = undefined;

        if (filterBar.count > 0) {
            text = String(filterBar.count);
        }

        return (
            <Button
                variant={"ghost"}
                size={"sm"}
                onClick={() => presenter.toggleFilterBar()}
                aria-label={"Filter activity"}
                aria-expanded={filterBar.open}
                icon={<FilterIcon />}
                text={text}
                // Tinted rather than solid: `primary` is the Save button's weight, and this is a
                // view control.
                className={cn(highlighted && "bg-primary-subtle fill-primary-default")}
            />
        );
    }
);
