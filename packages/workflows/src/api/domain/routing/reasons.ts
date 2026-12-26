export const ROUTING_SKIP_REASONS = {
    requester: "The requester cannot review.",
    notMember: "Not a member of the step's teams.",
    excluded: "Excluded from reviews.",
    cannotRead: "Cannot read this content."
} as const;

export type RoutingSkipReason = (typeof ROUTING_SKIP_REASONS)[keyof typeof ROUTING_SKIP_REASONS];

export const ROUTING_TEAM_TARGET_SKIP_REASON = "Not one of the step's teams.";

export const ROUTING_FAILED_REASON = "Routing failed; the step went to the pool.";

export const ROUTING_NO_CANDIDATE_REASON = "No eligible candidate; the step went to the pool.";
