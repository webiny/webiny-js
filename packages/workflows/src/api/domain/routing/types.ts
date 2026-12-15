import type { AssignmentDecision } from "~/api/domain/assignment/types.js";
import type { AssignmentSource } from "~/api/domain/assignment/types.js";
import type { TargetContextFolder } from "~/api/domain/review/types.js";
import type { WorkflowExclusion } from "~/api/domain/settings/types.js";
import type { ReviewStepConfig } from "~/api/domain/workflow/types.js";
import type { RoutingSkipReason } from "./reasons.js";
import type { RoutingStrategy } from "~/shared/workflow/RoutingStrategy.js";

export interface RoutingTargetReadScope {
    type: "target";
    targetId: string;
    targetRevisionId: string;
}

export interface RoutingFolderReadScope {
    type: "folder";
    folderId: string | null;
}

export type RoutingReadScope = RoutingTargetReadScope | RoutingFolderReadScope;

export interface RoutingUser {
    id: string;
    displayName: string;
}

export interface RoutingDirectoryUser {
    id: string;
    displayName: string;
    teams?: string[];
}

export type RoutingSource = Extract<
    AssignmentSource,
    "picked" | "rule" | "roundRobin" | "leastLoaded" | "pool"
>;

export type RoutingStrategyName = Exclude<RoutingStrategy, "none">;

export type RoutingTraceOutcome = "matched" | "notMatched" | "skipped" | "notEvaluated";

export type RoutingCondition = "requesterUser" | "requesterTeam" | "folder";

export interface RoutingTraceEntry {
    ruleId: string;
    outcome: RoutingTraceOutcome;
    reason: string | null;
    failedConditions?: RoutingCondition[];
}

export interface RoutingInspectionTraceEntry extends RoutingTraceEntry {
    failedConditions: RoutingCondition[];
}

export interface RoutingSkippedUser {
    userId: string;
    displayName: string | null;
    reason: string;
}

export interface RoutingRuleLocalFacts {
    requesterId: string;
    modelId: string | null;
    folder: TargetContextFolder | null;
}

export interface RoutingRuleFacts extends RoutingRuleLocalFacts {
    requesterTeamIds: string[];
    folderChainIds: string[];
}

export interface RoutingEvaluateParams {
    config: ReviewStepConfig;
    model: string;
    workflowId: string | null;
    reviewId: string | null;
    stepId: string;
    requesterId: string;
    pickedUserId: string | null;
    folder: TargetContextFolder | null;
    read: RoutingReadScope;
    now: Date;
    explain?: boolean;
}

export interface RoutingEvaluation {
    owner: RoutingUser | null;
    source: RoutingSource;
    ruleId: string | null;
    strategy: RoutingStrategy;
    candidateTeamIds: string[];
    reason: string | null;
    records: AssignmentDecision[];
    trace: RoutingTraceEntry[];
    skipped: RoutingSkippedUser[];
    strategyOrder?: RoutingUser[];
}

export interface RoutingMembersParams {
    teamIds: string[];
    requesterId: string;
    model: string;
    read: RoutingReadScope;
    now: Date;
}

export interface RoutingMember {
    id: string;
    displayName: string;
    teamIds: string[];
    exclusion: WorkflowExclusion | null;
    canRead: boolean;
}

export interface RoutingUserCheckParams {
    userId: string;
    teamIds: string[];
    requesterId: string;
    model: string;
    read: RoutingReadScope;
    now: Date;
}

export interface RoutingUserCheck {
    user: RoutingUser | null;
    skipReason: RoutingSkipReason | null;
}

export interface RoutingInspection {
    owner: RoutingUser | null;
    source: RoutingSource;
    ruleId: string | null;
    strategy: RoutingStrategy;
    trace: RoutingInspectionTraceEntry[];
    skipped: RoutingSkippedUser[];
    narrowedTeamId: string | null;
    candidateIds: string[];
    candidateCount: number;
}

export interface StepCandidate {
    id: string;
    displayName: string;
    teamIds: string[];
    excluded: boolean;
    excludedReason: string | null;
}
