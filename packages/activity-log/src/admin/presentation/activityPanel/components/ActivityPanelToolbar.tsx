import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { IconButton } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { ReactComponent as RefreshIcon } from "@webiny/icons/refresh.svg";
import type { ActivityPanelPresenter } from "../abstractions.js";
import { ActivityFilterToggle } from "./ActivityFilterToggle.js";

interface ActivityPanelToolbarProps {
    presenter: ActivityPanelPresenter.Interface;
}

/**
 * One line saying what the reader is looking at, with the controls that change it.
 *
 * Refresh is not decoration. A save refreshes the timeline by itself, but where the read model lags
 * past the automatic retries (DynamoDB with OpenSearch), refresh is the difference between waiting
 * and being stuck with a stale panel.
 */
export const ActivityPanelToolbar = createReactiveComponent(
    ({ presenter }: ActivityPanelToolbarProps) => {
        const { vm } = presenter;

        return (
            <div className={"flex shrink-0 items-center gap-sm px-md pb-sm"}>
                <Text as={"div"} size={"sm"} className={"min-w-0 flex-1 text-neutral-strong"}>
                    {vm.headline}
                </Text>
                <ActivityFilterToggle presenter={presenter} />
                <IconButton
                    variant={"ghost"}
                    size={"sm"}
                    aria-label={"Refresh activity"}
                    icon={<RefreshIcon />}
                    disabled={!vm.mounted || vm.loading || vm.refreshing}
                    onClick={() => presenter.reload()}
                />
            </div>
        );
    }
);
