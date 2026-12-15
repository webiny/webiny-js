import React from "react";
import { FormComponentDescription } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";

interface SettingsMutedTextProps {
    muted: boolean;
    text: string;
}

export const SettingsMutedText = ({ muted, text }: SettingsMutedTextProps) => {
    if (muted) {
        return (
            <FormComponentDescription className="mb-0" data-muted="" text={<Text>{text}</Text>} />
        );
    }

    return <Text>{text}</Text>;
};
