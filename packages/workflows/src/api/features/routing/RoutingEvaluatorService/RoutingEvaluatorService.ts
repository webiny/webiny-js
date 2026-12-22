import { RoutingTrace } from "~/api/domain/routing/RoutingTrace.js";
import { RoutingConditionsCheck } from "~/api/domain/routing/RoutingConditionsCheck.js";
import { RoutingCandidates } from "~/api/domain/routing/RoutingCandidates.js";
import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { ListUsersUseCase } from "@webiny/api-core/features/users/ListUsers/index.js";
import { ListUserTeamsUseCase } from "@webiny/api-core/features/users/ListUserTeams/index.js";
import type { ListUsersWhere } from "@webiny/api-core/features/users/shared/types.js";
import type { AdminUser } from "@webiny/api-core/types/users.js";
import type { AssignmentDecision } from "~/api/domain/assignment/types.js";
import { ExclusionPeriod } from "~/shared/settings/ExclusionPeriod.js";
import type { WorkflowExclusion } from "~/api/domain/settings/types.js";
import { RoutingDependencyError } from "~/api/domain/routing/errors.js";
import { ROUTING_NO_CANDIDATE_REASON } from "~/api/domain/routing/reasons.js";
import { ROUTING_SKIP_REASONS } from "~/api/domain/routing/reasons.js";
import { ROUTING_TEAM_TARGET_SKIP_REASON } from "~/api/domain/routing/reasons.js";
import { type RoutingSkipReason } from "~/api/domain/routing/reasons.js";
import type { RoutingDirectoryUser } from "~/api/domain/routing/types.js";
import type { RoutingMember } from "~/api/domain/routing/types.js";
import type { RoutingRuleFacts } from "~/api/domain/routing/types.js";
import type { RoutingRuleLocalFacts } from "~/api/domain/routing/types.js";
import type { RoutingSkippedUser } from "~/api/domain/routing/types.js";
import type { RoutingTraceEntry } from "~/api/domain/routing/types.js";
import { WorkflowModelParserService } from "~/api/features/model/WorkflowModelParserService/index.js";
import { GetWorkflowSettingsUseCase } from "~/api/features/settings/GetWorkflowSettings/abstractions.js";
import { ReviewTargetReadAccess } from "~/api/features/review/ReviewTargetReadAccess/abstractions.js";
import { ReviewTargetFolderChain } from "~/api/features/review/ReviewTargetFolderChain/abstractions.js";
import { RoutingStrategyService } from "~/api/features/routing/RoutingStrategyService/abstractions.js";
import { RoutingEvaluatorService as Abstraction } from "./abstractions.js";

interface RoutingMemberLoadParams {
    teamIds: string[];
    userId: string | null;
    model: string;
    now: Date;
    skipExclusionsWithoutMembers: boolean;
}

interface RoutingMemberLoad {
    members: AdminUser[];
    exclusions: WorkflowExclusion[];
    readAccess: ReviewTargetReadAccess.Interface | null;
}

type RoutingMemberLoadError = ListUsersUseCase.Error | GetWorkflowSettingsUseCase.Error;

class RoutingEvaluatorServiceImpl implements Abstraction.Interface {
    public constructor(
        private identityContext: IdentityContext.Interface,
        private listUsers: ListUsersUseCase.Interface,
        private listUserTeams: ListUserTeamsUseCase.Interface,
        private getSettings: GetWorkflowSettingsUseCase.Interface,
        private readAccesses: ReviewTargetReadAccess.Interface[],
        private folderChains: ReviewTargetFolderChain.Interface[],
        private strategies: RoutingStrategyService.Interface,
        private modelParser: WorkflowModelParserService.Interface
    ) {}

    public async evaluate(params: Abstraction.EvaluateParams): Abstraction.EvaluateReturn {
        const { config } = params;
        const strategy = config.assignment.strategy;
        const rules = config.assignment.rules;
        const explain = params.explain === true;
        const skips: AssignmentDecision[] = [];
        const trace: RoutingTraceEntry[] = [];
        const skipped: RoutingSkippedUser[] = [];
        const pickedUserId = config.assignment.allowManualPick ? params.pickedUserId : null;

        let members: RoutingDirectoryUser[] = [];
        let exclusions: WorkflowExclusion[] = [];
        let readAccess: ReviewTargetReadAccess.Interface | null = null;
        const needsMembers =
            Boolean(pickedUserId) ||
            strategy !== "none" ||
            rules.some(rule => rule.target.type === "user");
        if (needsMembers && config.teams.length > 0) {
            const loaded = await this.loadMembers({
                teamIds: config.teams,
                userId: null,
                model: params.model,
                now: params.now,
                skipExclusionsWithoutMembers: false
            });
            if (loaded.isFail()) {
                return Result.fail(
                    new RoutingDependencyError(loaded.error, {
                        candidateTeamIds: config.teams,
                        ruleId: null,
                        skips
                    })
                );
            }
            members = loaded.value.members;
            exclusions = loaded.value.exclusions;
            readAccess = loaded.value.readAccess;
        }
        const memberIds = members.map(member => member.id);

        if (pickedUserId) {
            const member = members.find(item => item.id === pickedUserId);
            let reason: RoutingSkipReason | null = RoutingCandidates.skipReason({
                userId: pickedUserId,
                requesterId: params.requesterId,
                memberIds,
                exclusions
            });
            if (!reason && member) {
                let readable: string[] = [];
                if (readAccess) {
                    readable = await readAccess.filterReadableUsers({
                        model: params.model,
                        read: params.read,
                        users: [member]
                    });
                }
                if (readable.includes(member.id)) {
                    return Result.ok(
                        RoutingTrace.evaluation({
                            owner: { id: member.id, displayName: member.displayName },
                            source: "picked",
                            ruleId: null,
                            strategy,
                            candidateTeamIds: [...config.teams],
                            reason: null,
                            skips,
                            trace,
                            skipped
                        })
                    );
                }
                reason = ROUTING_SKIP_REASONS.cannotRead;
            }
            const pickReason = reason ?? ROUTING_SKIP_REASONS.notMember;
            skips.push({
                kind: "skip",
                userId: pickedUserId,
                source: "picked",
                ruleId: null,
                by: null,
                reason: pickReason
            });
            let shownPickReason: string = pickReason;
            if (pickReason === ROUTING_SKIP_REASONS.excluded) {
                shownPickReason =
                    exclusions.find(item => item.userId === pickedUserId)?.reason || pickReason;
            }
            skipped.push({
                userId: pickedUserId,
                displayName: member?.displayName ?? null,
                reason: shownPickReason
            });
        }

        let candidateTeamIds = [...config.teams];
        let ruleId: string | null = null;
        let decidedIndex = -1;
        if (rules.length > 0) {
            let requesterTeamIds: string[] | null = null;
            let folderChainIds: string[] | null = null;
            const modelId = this.modelParser.parse(params.model)?.modelId ?? null;

            const ruleTargetUsers: RoutingDirectoryUser[] = [];
            for (const rule of rules) {
                if (rule.target.type !== "user") {
                    continue;
                }
                const targetId = rule.target.id;
                const member = members.find(item => item.id === targetId);
                const reason = RoutingCandidates.skipReason({
                    userId: targetId,
                    requesterId: params.requesterId,
                    memberIds,
                    exclusions
                });
                if (!reason && member && !ruleTargetUsers.includes(member)) {
                    ruleTargetUsers.push(member);
                }
            }
            let readableRuleTargets: string[] = [];
            if (readAccess && ruleTargetUsers.length > 0) {
                readableRuleTargets = await readAccess.filterReadableUsers({
                    model: params.model,
                    read: params.read,
                    users: ruleTargetUsers
                });
            }

            for (const [ruleIndex, rule] of rules.entries()) {
                const localFacts: RoutingRuleLocalFacts = {
                    requesterId: params.requesterId,
                    modelId,
                    folder: params.folder
                };
                const localMatch = RoutingConditionsCheck.of(rule.conditions).matchesLocal(
                    localFacts
                );
                if (!explain && !localMatch) {
                    trace.push({ ruleId: rule.id, outcome: "notMatched", reason: null });
                    continue;
                }
                if (rule.conditions.requesterTeamId && requesterTeamIds === null) {
                    // oxlint-disable-next-line no-await-in-loop -- runs at most once per call: the teams are kept after the first read.
                    const teams = await this.listUserTeams.execute(params.requesterId);
                    requesterTeamIds = teams.isOk() ? teams.value.map(team => team.id) : [];
                }
                const folderCondition = rule.conditions.folder;
                if (
                    folderCondition &&
                    params.folder &&
                    folderCondition.type === params.folder.type &&
                    folderChainIds === null
                ) {
                    const folderChain = this.folderChains.findLast(item =>
                        item.canHandle(params.model)
                    );
                    if (!folderChain) {
                        return Result.fail(
                            new RoutingDependencyError(
                                new Error(`No folder chain is registered for "${params.model}".`),
                                { candidateTeamIds: config.teams, ruleId: null, skips }
                            )
                        );
                    }
                    try {
                        // oxlint-disable-next-line no-await-in-loop -- runs at most once per call: the folder chain is kept after the first read.
                        folderChainIds = await folderChain.listFolderChainIds({
                            model: params.model,
                            folderId: params.folder.id
                        });
                    } catch (error) {
                        return Result.fail(
                            new RoutingDependencyError(error, {
                                candidateTeamIds: config.teams,
                                ruleId: null,
                                skips
                            })
                        );
                    }
                }
                const facts: RoutingRuleFacts = {
                    ...localFacts,
                    requesterTeamIds: requesterTeamIds ?? [],
                    folderChainIds: folderChainIds ?? []
                };
                if (!RoutingConditionsCheck.of(rule.conditions).matches(facts)) {
                    const notMatched: RoutingTraceEntry = {
                        ruleId: rule.id,
                        outcome: "notMatched",
                        reason: null
                    };
                    if (explain) {
                        notMatched.failedConditions = RoutingConditionsCheck.of(
                            rule.conditions
                        ).failed(facts);
                    }
                    trace.push(notMatched);
                    continue;
                }
                if (rule.target.type === "team") {
                    if (!config.teams.includes(rule.target.id)) {
                        trace.push({
                            ruleId: rule.id,
                            outcome: "skipped",
                            reason: ROUTING_TEAM_TARGET_SKIP_REASON
                        });
                        skips.push({
                            kind: "skip",
                            userId: null,
                            source: "rule",
                            ruleId: rule.id,
                            by: null,
                            reason: ROUTING_TEAM_TARGET_SKIP_REASON
                        });
                        continue;
                    }
                    trace.push({ ruleId: rule.id, outcome: "matched", reason: null });
                    ruleId = rule.id;
                    candidateTeamIds = [rule.target.id];
                    decidedIndex = ruleIndex;
                    break;
                }
                const targetId = rule.target.id;
                const member = members.find(item => item.id === targetId);
                let reason: RoutingSkipReason | null = RoutingCandidates.skipReason({
                    userId: targetId,
                    requesterId: params.requesterId,
                    memberIds,
                    exclusions
                });
                if (!reason && member) {
                    if (readableRuleTargets.includes(member.id)) {
                        trace.push({ ruleId: rule.id, outcome: "matched", reason: null });
                        if (explain) {
                            const notEvaluated = RoutingTrace.notEvaluated(rules, ruleIndex + 1);
                            trace.push(...notEvaluated);
                        }
                        return Result.ok(
                            RoutingTrace.evaluation({
                                owner: { id: member.id, displayName: member.displayName },
                                source: "rule",
                                ruleId: rule.id,
                                strategy,
                                candidateTeamIds: [...config.teams],
                                reason: null,
                                skips,
                                trace,
                                skipped
                            })
                        );
                    }
                    reason = ROUTING_SKIP_REASONS.cannotRead;
                }
                const skipReason = reason ?? ROUTING_SKIP_REASONS.notMember;
                let shownReason: string = skipReason;
                if (skipReason === ROUTING_SKIP_REASONS.excluded) {
                    shownReason =
                        exclusions.find(item => item.userId === targetId)?.reason || skipReason;
                }
                trace.push({ ruleId: rule.id, outcome: "skipped", reason: shownReason });
                skipped.push({
                    userId: targetId,
                    displayName: member?.displayName ?? null,
                    reason: shownReason
                });
                skips.push({
                    kind: "skip",
                    userId: targetId,
                    source: "rule",
                    ruleId: rule.id,
                    by: null,
                    reason: skipReason
                });
            }
        }

        if (explain && decidedIndex >= 0) {
            const notEvaluated = RoutingTrace.notEvaluated(rules, decidedIndex + 1);
            trace.push(...notEvaluated);
        }

        if (strategy === "none") {
            return Result.ok(
                RoutingTrace.evaluation({
                    owner: null,
                    source: "pool",
                    ruleId,
                    strategy,
                    candidateTeamIds,
                    reason: null,
                    skips,
                    trace,
                    skipped
                })
            );
        }
        const routingCandidates = RoutingCandidates.from({
            members,
            candidateTeamIds,
            requesterId: params.requesterId,
            exclusions
        });
        const strategySkips = routingCandidates.skips({
            pickedUserId,
            ruleSkippedUserIds: skips.flatMap(item => (item.userId ? [item.userId] : []))
        });
        for (const strategySkip of strategySkips) {
            skips.push({
                kind: "skip",
                userId: strategySkip.userId,
                source: strategy,
                ruleId,
                by: null,
                reason: strategySkip.reason
            });
            skipped.push({
                userId: strategySkip.userId,
                displayName: strategySkip.displayName,
                reason: strategySkip.shownReason
            });
        }
        const candidates = routingCandidates.list();
        const ordered = await this.strategies.order({
            strategy,
            candidates,
            model: params.model,
            workflowId: params.workflowId,
            reviewId: params.reviewId,
            stepId: params.stepId
        });
        if (ordered.isFail()) {
            return Result.fail(
                new RoutingDependencyError(ordered.error, { candidateTeamIds, ruleId, skips })
            );
        }
        const strategyOrder = explain ? ordered.value : undefined;
        const membersById = new Map(members.map(member => [member.id, member]));
        const orderedUsers = ordered.value.map(candidate => {
            return membersById.get(candidate.id) ?? candidate;
        });
        let readable: string[] = [];
        if (readAccess && orderedUsers.length > 0) {
            readable = await readAccess.filterReadableUsers({
                model: params.model,
                read: params.read,
                users: orderedUsers,
                limit: 1
            });
        }
        for (const candidate of ordered.value) {
            if (readable.includes(candidate.id)) {
                return Result.ok(
                    RoutingTrace.evaluation({
                        owner: candidate,
                        source: strategy,
                        ruleId,
                        strategy,
                        candidateTeamIds,
                        reason: null,
                        skips,
                        trace,
                        skipped,
                        strategyOrder
                    })
                );
            }
            skips.push({
                kind: "skip",
                userId: candidate.id,
                source: strategy,
                ruleId,
                by: null,
                reason: ROUTING_SKIP_REASONS.cannotRead
            });
            skipped.push({
                userId: candidate.id,
                displayName: candidate.displayName,
                reason: ROUTING_SKIP_REASONS.cannotRead
            });
        }
        return Result.ok(
            RoutingTrace.evaluation({
                owner: null,
                source: "pool",
                ruleId,
                strategy,
                candidateTeamIds,
                reason: ROUTING_NO_CANDIDATE_REASON,
                skips,
                trace,
                skipped,
                strategyOrder
            })
        );
    }

    public async listMembers(params: Abstraction.MembersParams): Abstraction.MembersReturn {
        if (params.teamIds.length === 0) {
            return Result.ok([]);
        }
        const loaded = await this.loadMembers({
            teamIds: params.teamIds,
            userId: null,
            model: params.model,
            now: params.now,
            skipExclusionsWithoutMembers: false
        });
        if (loaded.isFail()) {
            return Result.fail(new RoutingDependencyError(loaded.error));
        }
        const { exclusions, readAccess } = loaded.value;

        const users = loaded.value.members
            .filter(user => user.id !== params.requesterId)
            .sort((a, b) => RoutingCandidates.compareIds(a.id, b.id));
        let readable: string[] = [];
        if (readAccess && users.length > 0) {
            readable = await readAccess.filterReadableUsers({
                model: params.model,
                read: params.read,
                users
            });
        }
        const members: RoutingMember[] = [];
        for (const user of users) {
            const canRead = readable.includes(user.id);
            const exclusion = exclusions.find(item => item.userId === user.id);
            members.push({
                id: user.id,
                displayName: user.displayName,
                teamIds: [...(user.teams ?? [])],
                exclusion: exclusion ? { ...exclusion } : null,
                canRead
            });
        }
        return Result.ok(members);
    }

    public async checkUser(params: Abstraction.UserCheckParams): Abstraction.UserCheckReturn {
        if (params.userId === params.requesterId) {
            return Result.ok({ user: null, skipReason: ROUTING_SKIP_REASONS.requester });
        }
        if (params.teamIds.length === 0) {
            return Result.ok({ user: null, skipReason: ROUTING_SKIP_REASONS.notMember });
        }
        const loaded = await this.loadMembers({
            teamIds: params.teamIds,
            userId: params.userId,
            model: params.model,
            now: params.now,
            skipExclusionsWithoutMembers: true
        });
        if (loaded.isFail()) {
            return Result.fail(new RoutingDependencyError(loaded.error));
        }
        const { exclusions, readAccess } = loaded.value;
        const member = loaded.value.members[0];
        if (!member) {
            return Result.ok({ user: null, skipReason: ROUTING_SKIP_REASONS.notMember });
        }
        const user = { id: member.id, displayName: member.displayName };

        if (exclusions.some(exclusion => exclusion.userId === params.userId)) {
            return Result.ok({ user, skipReason: ROUTING_SKIP_REASONS.excluded });
        }

        let readable: string[] = [];
        if (readAccess) {
            readable = await readAccess.filterReadableUsers({
                model: params.model,
                read: params.read,
                users: [member]
            });
        }
        if (!readable.includes(member.id)) {
            return Result.ok({ user, skipReason: ROUTING_SKIP_REASONS.cannotRead });
        }
        return Result.ok({ user, skipReason: null });
    }

    private async loadMembers(
        params: RoutingMemberLoadParams
    ): Promise<Result<RoutingMemberLoad, RoutingMemberLoadError>> {
        const where: ListUsersWhere = { teams_in: [...params.teamIds] };
        if (params.userId !== null) {
            where.id_in = [params.userId];
        }
        const listed = await this.identityContext.withoutAuthorization(() => {
            return this.listUsers.execute({ where });
        });
        if (listed.isFail()) {
            return Result.fail(listed.error);
        }
        const members = listed.value.filter(user => {
            if (params.userId !== null && user.id !== params.userId) {
                return false;
            }
            return params.teamIds.some(teamId => user.teams?.includes(teamId));
        });

        const readAccess = this.readAccesses.findLast(item => item.canHandle(params.model)) ?? null;

        if (members.length === 0 && params.skipExclusionsWithoutMembers) {
            return Result.ok({ members, exclusions: [], readAccess });
        }
        const settings = await this.getSettings.execute({ includeExpired: true });
        if (settings.isFail()) {
            return Result.fail(settings.error);
        }
        const now = params.now.getTime();
        const exclusions = settings.value.exclusions.filter(exclusion => {
            return ExclusionPeriod.from(exclusion.endsOn).isActiveAt(now);
        });
        return Result.ok({ members, exclusions, readAccess });
    }
}

export const RoutingEvaluatorService = Abstraction.createImplementation({
    implementation: RoutingEvaluatorServiceImpl,
    dependencies: [
        IdentityContext,
        ListUsersUseCase,
        ListUserTeamsUseCase,
        GetWorkflowSettingsUseCase,
        [ReviewTargetReadAccess, { multiple: true }],
        [ReviewTargetFolderChain, { multiple: true }],
        RoutingStrategyService,
        WorkflowModelParserService
    ]
});
