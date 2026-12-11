import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import type { ActivityPanelPresenter } from "../abstractions.js";
import { FilterDropdown } from "./FilterDropdown.js";

interface ActivityFilterBarProps {
    presenter: ActivityPanelPresenter.Interface;
}

/** The two filters, shown while the filter bar is open. */
export const ActivityFilterBar = createReactiveComponent(
    ({ presenter }: ActivityFilterBarProps) => {
        const { vm } = presenter;

        if (!vm.filterBar.open) {
            return null;
        }

        let actorFilter: React.ReactNode = null;

        if (vm.filterMenus.actor.offered) {
            actorFilter = (
                <FilterDropdown
                    menu={vm.filterMenus.actor}
                    onSelect={actorId => presenter.setActorFilter(actorId)}
                />
            );
        }

        return (
            <div
                className={
                    "flex shrink-0 items-center gap-sm border-b-sm border-neutral-dimmed bg-neutral-subtle px-md py-sm-plus"
                }
            >
                <FilterDropdown
                    menu={vm.filterMenus.revision}
                    onSelect={revision => presenter.setRevisionFilter(revision)}
                />
                {actorFilter}
            </div>
        );
    }
);
