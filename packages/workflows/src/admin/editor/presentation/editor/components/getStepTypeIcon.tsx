import React from "react";
import { ReactComponent as AutoAwesomeIcon } from "@webiny/icons/auto_awesome.svg";
import { ReactComponent as BoltIcon } from "@webiny/icons/bolt.svg";
import { ReactComponent as GroupIcon } from "@webiny/icons/group.svg";
import { AI_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { AUTOMATION_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";

// The type tag and picker icon of a step type (design README 3): People, Automation, AI; none for an unknown type.
export const getStepTypeIcon = (type: string): React.ReactElement | null => {
    if (type === REVIEW_STEP_TYPE) {
        return <GroupIcon />;
    }
    if (type === AUTOMATION_STEP_TYPE) {
        return <BoltIcon />;
    }
    if (type === AI_STEP_TYPE) {
        return <AutoAwesomeIcon />;
    }
    return null;
};
