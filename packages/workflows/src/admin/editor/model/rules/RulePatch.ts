import type { RuleFolderValue } from "~/admin/editor/model/assignment/RuleFolderValue.js";
import type { RuleTargetValue } from "~/admin/editor/model/assignment/RuleTargetValue.js";

export interface RulePatch {
    requesterUserId?: string | null;
    requesterTeamId?: string | null;
    folder?: RuleFolderValue | null;
    target?: RuleTargetValue | null;
}
