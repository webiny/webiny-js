import React from "react";
import { Button } from "@webiny/admin-ui";
import { useFeature } from "@webiny/app-admin";
import type { TenantEntry } from "~/admin/types.js";
import { TenantMovesFeature } from "./feature.js";

interface ShowMoveButtonProps {
    entry: TenantEntry;
}

export const ShowMoveButton = ({ entry }: ShowMoveButtonProps) => {
    const { panelPresenter } = useFeature(TenantMovesFeature);

    return (
        <Button
            size={"sm"}
            variant={"tertiary"}
            text={"Show move"}
            onClick={() => panelPresenter.open(entry)}
        />
    );
};
