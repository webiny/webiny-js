import React from "react";
import { useCallback } from "react";
import { Button } from "@webiny/admin-ui";
import { useFeature } from "@webiny/app-admin";
import type { TenantEntry } from "~/admin/types.js";
import type { TenantMoveListPresenter } from "./abstractions.js";
import { TenantMovesFeature } from "./feature.js";
import { useMoveRequest } from "./useMoveRequest.js";

interface TryMoveAgainProps {
    entry: TenantEntry;
    state: TenantMoveListPresenter.State;
}

export const TryMoveAgain = ({ entry, state }: TryMoveAgainProps) => {
    const { listPresenter } = useFeature(TenantMovesFeature);
    const send = useCallback(() => listPresenter.tryAgain(entry), [listPresenter, entry]);
    const tryAgain = useMoveRequest(send, "Could not try the move again");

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
