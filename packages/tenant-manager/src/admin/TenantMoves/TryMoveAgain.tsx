import React from "react";
import { useCallback } from "react";
import { Button } from "@webiny/admin-ui";
import { useToast } from "@webiny/admin-ui";
import { useFeature } from "@webiny/app-admin";
import type { TenantEntry } from "~/admin/types.js";
import type { TenantMoveListPresenter } from "./abstractions.js";
import { TenantMovesFeature } from "./feature.js";

interface TryMoveAgainProps {
    entry: TenantEntry;
    state: TenantMoveListPresenter.State;
}

export const TryMoveAgain = ({ entry, state }: TryMoveAgainProps) => {
    const { listPresenter } = useFeature(TenantMovesFeature);
    const toast = useToast();

    const tryAgain = useCallback(async () => {
        const result = await listPresenter.tryAgain(entry);
        if (result.isFail()) {
            toast.showWarningToast({
                title: "Could not try the move again",
                description: result.error.message,
                duration: Infinity
            });
        }
    }, [listPresenter, entry]);

    if (!state.canTryAgain) {
        return null;
    }

    return (
        <Button
            size={"sm"}
            variant={"tertiary"}
            text={"Try again"}
            disabled={state.isTryingAgain}
            onClick={tryAgain}
        />
    );
};
