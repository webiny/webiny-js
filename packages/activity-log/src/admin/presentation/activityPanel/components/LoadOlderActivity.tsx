import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { ActivityPanelPresenter } from "../abstractions.js";

interface LoadOlderActivityProps {
    presenter: ActivityPanelPresenter.Interface;
}

/** Offered only while older activity remains. */
export const LoadOlderActivity = createReactiveComponent(
    ({ presenter }: LoadOlderActivityProps) => {
        const { vm } = presenter;

        if (!vm.hasMore) {
            return null;
        }

        let text = "Load older activity";

        if (vm.loadingMore) {
            text = "Loading…";
        }

        return (
            <div
                className={
                    "flex flex-col items-center gap-xs border-t-sm border-neutral-dimmed p-sm-extra"
                }
            >
                <Button
                    variant={"secondary"}
                    size={"sm"}
                    disabled={vm.loadingMore}
                    onClick={() => presenter.loadMore()}
                    text={text}
                />
                <Text size={"sm"} className={"text-neutral-muted"}>
                    Records are kept permanently.
                </Text>
            </div>
        );
    }
);
