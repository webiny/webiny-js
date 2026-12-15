import { TEAMS_OFF_STEP_MESSAGE } from "~/admin/editor/model/teamsOffMessage.js";

export const STEP_DRAWER_MESSAGES = {
    untitledStep: "Untitled step",
    footerText: "Edits stay in this workflow until you save it.",
    done: "Done",
    tabErrorCount: (count: number): string => {
        if (count === 1) {
            return ", 1 error";
        }
        return `, ${count} errors`;
    },
    show: "Show",
    errorOnTab: (tab: string): string => `This step has an error on the ${tab} tab.`,
    teamsOffNotice: TEAMS_OFF_STEP_MESSAGE
} as const;
