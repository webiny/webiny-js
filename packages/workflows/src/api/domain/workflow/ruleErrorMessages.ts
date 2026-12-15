/**
 * The field of every rule-level failure (R288): the rule is named by `ruleId` in the error data,
 * not by an index, so the editor finds it again after a reorder.
 */
export const RULE_TARGET_FIELD = "config.assignment.rules.target";

/**
 * The field of a step whose rules share an id. The error names no `ruleId`: the id does not pick
 * out one rule.
 */
export const RULES_FIELD = "config.assignment.rules";

/** A user target who is not a member of the step's teams; checked on save (R122, Q51). */
export const RULE_TARGET_USER_NOT_MEMBER_MESSAGE =
    "The target user is not a member of the step's teams.";

/** A team target whose team no longer exists; checked on save while teams are on (D174). */
export const RULE_TARGET_TEAM_DELETED_MESSAGE = "The team was deleted.";

/** A team target outside the step's teams; checked on save and by the inspector (Q52). */
export const RULE_TARGET_TEAM_OUTSIDE_TEAMS_MESSAGE =
    "The target team is not one of the step's reviewing teams.";
