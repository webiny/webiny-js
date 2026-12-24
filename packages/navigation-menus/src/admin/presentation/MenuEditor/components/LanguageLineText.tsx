import React from "react";
import { Text } from "@webiny/admin-ui";
import { TimeAgo } from "@webiny/admin-ui";
import type { BuildLanguageLine } from "~/admin/presentation/MenuEditor/BuildStatus/abstractions.js";

interface LanguageLineTextProps {
    line: BuildLanguageLine;
}

export const LanguageLineText = ({ line }: LanguageLineTextProps) => {
    if (line.state === "failed") {
        return <>{line.text}</>;
    }
    if (line.state === "live") {
        return (
            <>
                {line.text}
                {line.builtAt ? <TimeAgo datetime={line.builtAt} /> : null}
            </>
        );
    }
    return (
        <>
            {line.text}
            {line.reason ? (
                <Text as={"div"} size={"sm"}>
                    {line.reason}
                </Text>
            ) : null}
        </>
    );
};
