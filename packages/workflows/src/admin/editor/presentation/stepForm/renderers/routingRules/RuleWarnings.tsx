import React from "react";
import { Alert } from "@webiny/admin-ui";
import { ReactComponent as ErrorOutlineIcon } from "@webiny/icons/error_outline.svg";

export interface RuleWarningsProps {
    index: number;
    warnings: string[];
}

export const RuleWarnings = ({ index, warnings }: RuleWarningsProps) => {
    if (warnings.length === 0) {
        return null;
    }

    return (
        <div className={"flex flex-col gap-xs"}>
            {warnings.map((warning, position) => (
                <Alert
                    key={`${position}:${warning}`}
                    type={"warning"}
                    variant={"subtle"}
                    size={"sm"}
                    icon={<ErrorOutlineIcon />}
                >
                    {`Rule ${index + 1}: ${warning}`}
                </Alert>
            ))}
        </div>
    );
};
