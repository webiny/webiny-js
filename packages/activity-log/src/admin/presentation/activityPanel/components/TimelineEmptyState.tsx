import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { EmptyState } from "@webiny/admin-ui";
import type { ActivityPanelPresenter } from "../abstractions.js";
import { LoadOlderActivity } from "./LoadOlderActivity.js";

interface TimelineEmptyStateProps {
    presenter: ActivityPanelPresenter.Interface;
}

/**
 * Two different statements that must not converge: nothing matches what the reader asked for,
 * and nothing was ever recorded.
 *
 * The second explains rather than asserts. All the panel has is zero records, and a capture that
 * failed is one of the reasons for zero: the recorder swallows its own errors so that a failure to
 * record never fails a save.
 *
 * With older pages still unread, neither holds yet, so the reader is offered those pages instead.
 */
export const TimelineEmptyState = createReactiveComponent(
    ({ presenter }: TimelineEmptyStateProps) => {
        const { vm } = presenter;

        if (vm.hasMore) {
            return (
                <>
                    <EmptyState
                        size={"sm"}
                        type={"content"}
                        title={"No activity to show yet"}
                        description={"Older activity hasn't been loaded."}
                    />
                    <LoadOlderActivity presenter={presenter} />
                </>
            );
        }

        if (vm.status === "empty-filtered") {
            return (
                <EmptyState
                    size={"sm"}
                    type={"select"}
                    title={"No activity matches these filters"}
                    description={vm.emptyFilteredHint}
                />
            );
        }

        return (
            <EmptyState
                size={"sm"}
                type={"content"}
                title={"No history for this entry"}
                description={
                    "We have no record of this entry's history, usually because it was last changed before activity was recorded. Nothing is missing here; there is simply nothing to show. Tracking starts with the next save."
                }
            />
        );
    }
);
