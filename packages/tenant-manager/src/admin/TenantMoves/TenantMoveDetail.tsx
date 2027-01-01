import React from "react";
import { Text } from "@webiny/admin-ui";
import type { TenantMoveListPresenter } from "./abstractions.js";

interface TenantMoveDetailProps {
    state: TenantMoveListPresenter.State;
}

export const TenantMoveDetail = ({ state }: TenantMoveDetailProps) => {
    if (!state.detail) {
        return null;
    }

    return (
        <Text
            as={"div"}
            size={"sm"}
            className={"text-neutral-muted whitespace-normal line-clamp-2"}
            title={state.detail}
        >
            {state.detail}
        </Text>
    );
};
