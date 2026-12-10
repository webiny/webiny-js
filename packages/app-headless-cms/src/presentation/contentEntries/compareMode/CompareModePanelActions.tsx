import { makeDecoratable } from "@webiny/react-composition";

export interface CompareModePanelActionsProps {
    baselineRevisionId: string;
    currentRevisionId: string;
}

/**
 * Buttons under the revision picker of the compare panel. Empty here: other apps decorate it to
 * add their own, like an AI summary of the same two revisions.
 */
export const CompareModePanelActions = makeDecoratable(
    "CmsCompareModePanelActions",
    (_props: CompareModePanelActionsProps) => {
        return null;
    }
);
