import React from "react";
import { Alert } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { ReactComponent as PersonIcon } from "@webiny/icons/person.svg";

interface ViaNoteProps {
    text: string;
}

/**
 * What actually ran, when something acted on a person's behalf. Quiet on purpose: it qualifies the
 * row rather than displacing the name of the person accountable for the change.
 */
export const ViaNote = ({ text }: ViaNoteProps) => (
    <Alert
        type={"info"}
        variant={"subtle"}
        icon={<PersonIcon />}
        className={"mt-xs px-xs-plus py-xs"}
    >
        <Text size={"sm"}>{text}</Text>
    </Alert>
);
