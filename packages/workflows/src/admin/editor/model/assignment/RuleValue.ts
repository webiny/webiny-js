import type { RuleFolderValue } from "./RuleFolderValue.js";
import type { RuleTargetValue } from "./RuleTargetValue.js";

export interface RuleValue {
    id: string;
    requesterUserId: string | null;
    requesterTeamId: string | null;
    folder: RuleFolderValue | null;
    target: RuleTargetValue | null;
    preserved: Record<string, unknown>;
}
