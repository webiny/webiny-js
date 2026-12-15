import React from "react";
import { Text } from "@webiny/admin-ui";
import { TimeAgo } from "@webiny/admin-ui";
import type { BuildLanguageLine } from "../BuildStatus/abstractions.js";

const NOT_BUILT_TEXT = "Not built";

interface LanguageLineTextProps {
    line: BuildLanguageLine;
}

export const LanguageLineText = ({ line }: LanguageLineTextProps) => {
    if (line.state === "failed") {
        return <>{`Failed: ${line.errorMessage ?? ""} The previous version stays live.`}</>;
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
            {NOT_BUILT_TEXT}
            {line.reason ? (
                <Text as={"div"} size={"sm"}>
                    {line.reason}
                </Text>
            ) : null}
        </>
    );
};
