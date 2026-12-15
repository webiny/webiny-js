import type { RoutingRule } from "~/api/domain/workflow/types.js";
import type { WorkflowExclusion } from "~/api/domain/settings/types.js";
import { ROUTING_SKIP_REASONS, type RoutingSkipReason } from "./reasons.js";
import type { RoutingDirectoryUser, RoutingUser } from "./types.js";

export interface RoutingCandidatesInput {
    members: RoutingDirectoryUser[];
    candidateTeamIds: string[];
    requesterId: string;
    exclusions: WorkflowExclusion[];
}

export interface StrategySkipsParams {
    pickedUserId: string | null;
    ruleSkippedUserIds: string[];
}

export interface StrategySkip {
    userId: string;
    displayName: string;
    reason: RoutingSkipReason;
    shownReason: string;
}

export interface RoutingUserEligibilityParams {
    userId: string;
    requesterId: string;
    memberIds: string[];
    exclusions: WorkflowExclusion[];
}

export class RoutingCandidates {
    private constructor(private readonly input: RoutingCandidatesInput) {}

    static from(input: RoutingCandidatesInput): RoutingCandidates {
        return new RoutingCandidates(input);
    }

    list(): RoutingUser[] {
        const input = this.input;
        return input.members
            .filter(member => {
                return (
                    member.id !== input.requesterId &&
                    input.candidateTeamIds.some(teamId => member.teams?.includes(teamId)) &&
                    !input.exclusions.some(exclusion => exclusion.userId === member.id)
                );
            })
            .map(member => ({ id: member.id, displayName: member.displayName }))
            .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    }

    skips(params: StrategySkipsParams): StrategySkip[] {
        const input = this.input;
        const skips: StrategySkip[] = [];
        for (const member of input.members) {
            if (!input.candidateTeamIds.some(id => member.teams?.includes(id))) {
                continue;
            }
            if (
                member.id === params.pickedUserId ||
                params.ruleSkippedUserIds.includes(member.id)
            ) {
                continue;
            }
            if (member.id === input.requesterId) {
                skips.push({
                    userId: member.id,
                    displayName: member.displayName,
                    reason: ROUTING_SKIP_REASONS.requester,
                    shownReason: ROUTING_SKIP_REASONS.requester
                });
                continue;
            }
            const exclusion = input.exclusions.find(item => item.userId === member.id);
            if (exclusion) {
                skips.push({
                    userId: member.id,
                    displayName: member.displayName,
                    reason: ROUTING_SKIP_REASONS.excluded,
                    shownReason: exclusion.reason || ROUTING_SKIP_REASONS.excluded
                });
            }
        }
        return skips.sort((a, b) => (a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0));
    }

    static skipReason(params: RoutingUserEligibilityParams): RoutingSkipReason | null {
        if (params.userId === params.requesterId) {
            return ROUTING_SKIP_REASONS.requester;
        }
        if (!params.memberIds.includes(params.userId)) {
            return ROUTING_SKIP_REASONS.notMember;
        }
        if (params.exclusions.some(exclusion => exclusion.userId === params.userId)) {
            return ROUTING_SKIP_REASONS.excluded;
        }
        return null;
    }

    static narrowedTeamId(rules: RoutingRule[], ruleId: string | null): string | null {
        const rule = rules.find(item => item.id === ruleId);
        if (rule && rule.target.type === "team") {
            return rule.target.id;
        }
        return null;
    }

    static orderLeastLoaded(
        candidates: RoutingUser[],
        loads: ReadonlyMap<string, number>,
        lastAssignedOn: ReadonlyMap<string, string>
    ): RoutingUser[] {
        return [...candidates].sort((a, b) => {
            const load = (loads.get(a.id) ?? 0) - (loads.get(b.id) ?? 0);
            if (load !== 0) {
                return load;
            }
            const aOn = lastAssignedOn.get(a.id);
            const bOn = lastAssignedOn.get(b.id);
            if (aOn !== bOn) {
                if (!aOn) {
                    return -1;
                }
                if (!bOn) {
                    return 1;
                }
                const time = Date.parse(aOn) - Date.parse(bOn);
                if (time !== 0) {
                    return time;
                }
            }
            return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
        });
    }

    static orderRoundRobin(
        candidates: RoutingUser[],
        lastAssigneeId: string | null
    ): RoutingUser[] {
        if (!lastAssigneeId) {
            return [...candidates];
        }
        const index = candidates.findIndex(candidate => candidate.id > lastAssigneeId);
        if (index === -1) {
            return [...candidates];
        }
        return [...candidates.slice(index), ...candidates.slice(0, index)];
    }
}
