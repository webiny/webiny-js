import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import type { ActivityPanelPresenter } from "../abstractions.js";
import { CoverageNotice } from "./CoverageNotice.js";
import { LoadOlderActivity } from "./LoadOlderActivity.js";
import { RevisionGroup } from "./RevisionGroup.js";

interface PopulatedTimelineProps {
    presenter: ActivityPanelPresenter.Interface;
}

/** The revisions and their rows, newest first, with older pages on request. */
export const PopulatedTimeline = createReactiveComponent(
    ({ presenter }: PopulatedTimelineProps) => {
        const { vm } = presenter;

        return (
            <>
                <CoverageNotice notice={vm.coverageNotice} />
                {vm.groups.map(group => (
                    <RevisionGroup key={group.revision} presenter={presenter} group={group} />
                ))}
                <LoadOlderActivity presenter={presenter} />
            </>
        );
    }
);
