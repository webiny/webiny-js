import React from "react";
import { Text } from "@webiny/admin-ui";
import { TimeAgo } from "@webiny/admin-ui";
import type { BuildLanguageLine } from "../BuildStatus/abstractions.js";
import { BuildLanguageLineText } from "../BuildStatus/BuildLanguageLineText.js";

interface LanguageLineTextProps {
    line: BuildLanguageLine;
}

export const LanguageLineText = ({ line }: LanguageLineTextProps) => {
    if (line.state === "failed") {
        return <>{BuildLanguageLineText.failed(line)}</>;
    }
    if (line.state === "live") {
        return (
            <>
                {"Live · built "}
                {line.builtAt ? <TimeAgo datetime={line.builtAt} /> : null}
            </>
        );
    }
    return (
        <>
            {BuildLanguageLineText.NOT_BUILT}
            {line.reason ? (
                <Text as={"div"} size={"sm"}>
                    {line.reason}
                </Text>
            ) : null}
        </>
    );
};
