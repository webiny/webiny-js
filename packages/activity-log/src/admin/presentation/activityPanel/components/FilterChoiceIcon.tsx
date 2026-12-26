import React from "react";
import { ReactComponent as KeyIcon } from "@webiny/icons/key.svg";
import { ReactComponent as PersonIcon } from "@webiny/icons/person.svg";

interface FilterChoiceIconProps {
    kind: "person" | "machine";
}

/** Tells a machine from a person on the actor menu. */
export const FilterChoiceIcon = ({ kind }: FilterChoiceIconProps) => {
    if (kind === "machine") {
        return <KeyIcon />;
    }

    return <PersonIcon />;
};
