import React from "react";
import { Icon } from "@webiny/admin-ui";
import { Tooltip } from "@webiny/admin-ui";
import { ReactComponent as AutoAwesomeIcon } from "@webiny/icons/auto_awesome.svg";

interface SummaryMarkProps {
    generated: boolean;
}

/**
 * The mark on a model's sentence, and the only place it is drawn.
 *
 * Only a generated sentence takes it. That asymmetry is the whole signal: an exact record carries
 * no decoration, and the one kind that can be wrong is the one the eye catches. It trails the
 * sentence, so every line under a name starts at the name's own edge.
 */
export const SummaryMark = ({ generated }: SummaryMarkProps) => {
    if (!generated) {
        return null;
    }

    return (
        <Tooltip
            content={"Written by AI from the values that changed. It can be wrong."}
            trigger={
                <Icon
                    size={"sm"}
                    label={"AI-generated"}
                    icon={<AutoAwesomeIcon />}
                    className={"ml-xxs inline-block align-text-bottom fill-primary-default"}
                />
            }
        />
    );
};
