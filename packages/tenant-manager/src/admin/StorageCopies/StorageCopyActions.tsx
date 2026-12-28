import React from "react";
import { Button } from "@webiny/admin-ui";
import { useFeature } from "@webiny/app-admin";
import type { TenantEntry } from "~/admin/types.js";
import type { StorageCopyListPresenter } from "./abstractions.js";
import { StorageCopiesFeature } from "./feature.js";

interface StorageCopyActionsProps {
    entry: TenantEntry;
    state: StorageCopyListPresenter.State;
}

export const StorageCopyActions = ({ entry, state }: StorageCopyActionsProps) => {
    const { changePresenter, switchPresenter } = useFeature(StorageCopiesFeature);

    if (!state.canSwitch && !state.canCopyAgain) {
        return null;
    }

    return (
        <div className={"flex gap-xs"}>
            {state.canSwitch ? (
                <Button
                    size={"sm"}
                    variant={"primary"}
                    text={"Switch"}
                    onClick={() => switchPresenter.open(entry)}
                />
            ) : null}
            {state.canCopyAgain ? (
                <Button
                    size={"sm"}
                    variant={"tertiary"}
                    text={"Copy again"}
                    onClick={() => changePresenter.open(entry)}
                />
            ) : null}
        </div>
    );
};
