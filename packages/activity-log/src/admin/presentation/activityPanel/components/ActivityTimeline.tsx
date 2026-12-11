import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Skeleton } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { ActivityPanelPresenter } from "../abstractions.js";
import { ActivityFilterBar } from "./ActivityFilterBar.js";
import { PopulatedTimeline } from "./PopulatedTimeline.js";
import { TimelineEmptyState } from "./TimelineEmptyState.js";

interface ActivityTimelineProps {
    presenter: ActivityPanelPresenter.Interface;
}

/**
 * The timeline in whichever state it is in: loading, failed, empty for one of two reasons, or
 * populated.
 */
export const ActivityTimeline = createReactiveComponent(({ presenter }: ActivityTimelineProps) => {
    const { vm } = presenter;

    if (vm.loading) {
        return (
            <div className={"flex flex-col gap-sm p-sm-extra"} aria-busy={true}>
                <Skeleton className={"h-xl"} />
                <Skeleton className={"h-16"} />
                <Skeleton className={"h-16"} />
            </div>
        );
    }

    if (vm.error) {
        return (
            <Alert type={"danger"} variant={"subtle"} icon={null} className={"m-sm-extra"}>
                <Text size={"sm"}>{`Could not load activity: ${vm.error}`}</Text>
            </Alert>
        );
    }

    /*
     * Announced above the rows rather than replacing them. A save refreshes the timeline in place,
     * and swapping the reader's rows for a loading state on every save would make the refresh
     * worse than not having it.
     */
    let refreshing: React.ReactNode = null;

    if (vm.refreshing) {
        refreshing = (
            <Text
                as={"div"}
                size={"sm"}
                role={"status"}
                className={"px-sm-extra py-xs text-neutral-muted"}
            >
                Updating…
            </Text>
        );
    }

    let body: React.ReactNode = <TimelineEmptyState presenter={presenter} />;

    if (vm.status === "populated") {
        body = <PopulatedTimeline presenter={presenter} />;
    }

    return (
        <div className={"flex h-full min-h-0 flex-col"}>
            <ActivityFilterBar presenter={presenter} />
            <div className={"min-h-0 flex-1 overflow-y-auto"}>
                {refreshing}
                {body}
            </div>
        </div>
    );
});
