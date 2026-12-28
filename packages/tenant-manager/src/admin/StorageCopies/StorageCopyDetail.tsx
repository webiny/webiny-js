import React from "react";
import { Text } from "@webiny/admin-ui";
import type { StorageCopyListPresenter } from "./abstractions.js";

interface StorageCopyDetailProps {
    state: StorageCopyListPresenter.State;
}

export const StorageCopyDetail = ({ state }: StorageCopyDetailProps) => {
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
