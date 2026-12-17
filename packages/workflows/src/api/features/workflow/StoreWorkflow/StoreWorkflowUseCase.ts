import { ReviewStepConfigReader } from "~/api/domain/workflow/ReviewStepConfigReader.js";
import { isDeepStrictEqual } from "node:util";
import { Result } from "@webiny/feature/api";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { ListUsersUseCase } from "@webiny/api-core/features/users/ListUsers/index.js";
import { FeatureFlags } from "@webiny/api-core/features/featureFlags/abstractions.js";
import type { Team } from "@webiny/api-core/types/security.js";
import type { AdminUser } from "@webiny/api-core/types/users.js";
import { WorkflowRepository } from "~/api/domain/workflow/abstractions/WorkflowRepository.js";
import { WorkflowValidator } from "~/api/domain/workflow/WorkflowValidator.js";
import { StepTypeRegistryService } from "~/api/features/stepTypes/StepTypeRegistryService/index.js";
import { WorkflowModelParserService } from "~/api/features/model/WorkflowModelParserService/index.js";
import { RULE_TARGET_FIELD } from "~/api/domain/workflow/ruleErrorMessages.js";
import { RULE_TARGET_USER_NOT_MEMBER_MESSAGE } from "~/api/domain/workflow/ruleErrorMessages.js";
import { RULE_TARGET_TEAM_DELETED_MESSAGE } from "~/api/domain/workflow/ruleErrorMessages.js";
import { TEAMS_FEATURE_FLAG } from "~/api/constants.js";
import { ReviewTeamLoader } from "~/api/features/identity/ReviewTeamLoader/index.js";
import { WorkflowConflictError } from "~/api/domain/workflow/errors.js";
import { WorkflowNotFoundError } from "~/api/domain/workflow/errors.js";
import { WorkflowPersistenceError } from "~/api/domain/workflow/errors.js";
import { WorkflowValidationError } from "~/api/domain/workflow/errors.js";
import { WorkflowAfterCreateEvent } from "./events.js";
import { WorkflowAfterUpdateEvent } from "./events.js";
import { WorkflowBeforeCreateEvent } from "./events.js";
import { WorkflowBeforeUpdateEvent } from "./events.js";
import { StoreWorkflowUseCase as UseCase } from "./abstractions.js";
import { WorkflowErrorCode } from "~/shared/workflow/errors.js";
import { AI_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";

class StoreWorkflowUseCaseImpl implements UseCase.Interface {
    constructor(
        private repository: WorkflowRepository.Interface,
        private eventPublisher: EventPublisher.Interface,
        private identityContext: IdentityContext.Interface,
        private listUsers: ListUsersUseCase.Interface,
        private stepTypes: StepTypeRegistryService.Interface,
        private modelParser: WorkflowModelParserService.Interface,
        private featureFlags: FeatureFlags.Interface,
        private teamLoader: ReviewTeamLoader.Interface
    ) {}

    async execute(input: UseCase.Input): UseCase.Return {
        const validation = WorkflowValidator.validate(
            input.workflow,
            step => {
                const stepType = this.stepTypes.get(step.type);
                if (!stepType) {
                    let message = `Step "${step.title}" uses an unknown step type "${step.type}".`;
                    if (step.type === AI_STEP_TYPE) {
                        message = `Step "${step.title}" uses the step type "ai", which is not available.`;
                    }
                    return Result.fail(
                        new WorkflowValidationError(message, { stepId: step.id, field: "type" })
                    );
                }
                return stepType.validate({ step, workflow: input.workflow });
            },
            model => this.modelParser.parse(model) !== null
        );
        if (validation.isFail()) {
            return Result.fail(validation.error);
        }
        const values = validation.value;

        const userTargetIds = new Set<string>();
        for (const step of values.steps) {
            const config =
                step.type === REVIEW_STEP_TYPE ? ReviewStepConfigReader.parse(step.config) : null;
            for (const rule of config?.assignment.rules ?? []) {
                if (rule.target.type === "user") {
                    userTargetIds.add(rule.target.id);
                }
            }
        }
        if (userTargetIds.size > 0) {
            const userIds = [...userTargetIds];
            let listed: Result<AdminUser[], ListUsersUseCase.Error>;
            try {
                listed = await this.identityContext.withoutAuthorization(() => {
                    return this.listUsers.execute({ where: { id_in: userIds } });
                });
            } catch (error) {
                return Result.fail(new WorkflowPersistenceError(error));
            }
            if (listed.isFail()) {
                return Result.fail(new WorkflowPersistenceError(listed.error));
            }
            const usersById = new Map<string, AdminUser>();
            for (const user of listed.value) {
                usersById.set(user.id, user);
            }

            for (const step of values.steps) {
                const isReviewStep = step.type === REVIEW_STEP_TYPE;
                const config = isReviewStep ? ReviewStepConfigReader.parse(step.config) : null;
                if (!config) {
                    continue;
                }
                const invalid = config.assignment.rules.find(rule => {
                    if (rule.target.type !== "user") {
                        return false;
                    }
                    const user = usersById.get(rule.target.id);
                    const teams = user?.teams ?? [];
                    return !teams.some(team => config.teams.includes(team));
                });
                if (invalid) {
                    return Result.fail(
                        new WorkflowValidationError(RULE_TARGET_USER_NOT_MEMBER_MESSAGE, {
                            stepId: step.id,
                            field: RULE_TARGET_FIELD,
                            ruleId: invalid.id
                        })
                    );
                }
            }
        }

        const teamTargetIds = new Set<string>();
        for (const step of values.steps) {
            const config =
                step.type === REVIEW_STEP_TYPE ? ReviewStepConfigReader.parse(step.config) : null;
            for (const rule of config?.assignment.rules ?? []) {
                if (rule.target.type === "team") {
                    teamTargetIds.add(rule.target.id);
                }
            }
        }
        if (teamTargetIds.size > 0 && this.featureFlags.get().isEnabled(TEAMS_FEATURE_FLAG)) {
            let loaded: Result<Team[], ReviewTeamLoader.Error>;
            try {
                loaded = await this.teamLoader.load([...teamTargetIds]);
            } catch (error) {
                return Result.fail(new WorkflowPersistenceError(error));
            }
            if (loaded.isFail()) {
                return Result.fail(new WorkflowPersistenceError(loaded.error));
            }
            const existingTeamIds = new Set(loaded.value.map(team => team.id));
            for (const step of values.steps) {
                const isReviewStep = step.type === REVIEW_STEP_TYPE;
                const config = isReviewStep ? ReviewStepConfigReader.parse(step.config) : null;
                const deleted = config?.assignment.rules.find(rule => {
                    return rule.target.type === "team" && !existingTeamIds.has(rule.target.id);
                });
                if (deleted) {
                    return Result.fail(
                        new WorkflowValidationError(RULE_TARGET_TEAM_DELETED_MESSAGE, {
                            stepId: step.id,
                            field: RULE_TARGET_FIELD,
                            ruleId: deleted.id
                        })
                    );
                }
            }
        }

        const existingResult = await this.repository.get(values.id);
        if (existingResult.isFail() && existingResult.error.code !== WorkflowErrorCode.NotFound) {
            return Result.fail(existingResult.error);
        }
        const existing = existingResult.isOk() ? existingResult.value : null;

        if (existing && existing.savedOn !== input.savedOn) {
            return Result.fail(
                new WorkflowConflictError({
                    savedOn: existing.savedOn,
                    savedBy: existing.savedBy
                })
            );
        }
        if (!existing && input.savedOn) {
            return Result.fail(new WorkflowNotFoundError({ id: values.id }));
        }

        // One workflow per model: `limit: 10` is enough, and a race between two saves is accepted.
        const sameModel = await this.repository.list({
            where: { models_in: values.models },
            limit: 10
        });
        if (sameModel.isFail()) {
            return Result.fail(sameModel.error);
        }
        const other = sameModel.value.items.find(item => item.id !== values.id);
        if (other) {
            const model =
                other.models.find(item => values.models.includes(item)) ?? values.models[0];
            return Result.fail(
                new WorkflowValidationError(
                    `The model "${model}" already has a workflow: "${other.name}".`,
                    { field: "models", workflowId: other.id }
                )
            );
        }

        const storedSteps = new Map((existing?.steps ?? []).map(step => [step.id, step]));
        for (const step of values.steps) {
            const stepType = this.stepTypes.get(step.type);
            if (!stepType?.checkConfig) {
                continue;
            }
            const stored = storedSteps.get(step.id);
            if (
                stored &&
                stored.type === step.type &&
                isDeepStrictEqual(stored.config, step.config)
            ) {
                continue;
            }
            let checked: Result<void, WorkflowValidationError>;
            try {
                // oxlint-disable-next-line no-await-in-loop -- a step type's save-time check, only for changed steps.
                checked = await stepType.checkConfig({ step, workflow: values });
            } catch (error) {
                return Result.fail(new WorkflowPersistenceError(error));
            }
            if (checked.isFail()) {
                return Result.fail(checked.error);
            }
        }

        const actor = input.actor;

        if (existing) {
            try {
                await this.eventPublisher.publish(
                    new WorkflowBeforeUpdateEvent({ original: existing, workflow: values, actor })
                );
            } catch (error) {
                if (WorkflowValidationError.is(error)) {
                    return Result.fail(error);
                }
                throw error;
            }

            const updated = await this.repository.update(values);
            if (updated.isFail()) {
                return Result.fail(updated.error);
            }

            await this.eventPublisher.publish(
                new WorkflowAfterUpdateEvent({ original: existing, workflow: updated.value, actor })
            );
            return Result.ok(updated.value);
        }

        try {
            await this.eventPublisher.publish(
                new WorkflowBeforeCreateEvent({ workflow: values, actor })
            );
        } catch (error) {
            if (WorkflowValidationError.is(error)) {
                return Result.fail(error);
            }
            throw error;
        }

        const created = await this.repository.create(values);
        if (created.isFail()) {
            return Result.fail(created.error);
        }

        await this.eventPublisher.publish(
            new WorkflowAfterCreateEvent({ workflow: created.value, actor })
        );
        return Result.ok(created.value);
    }
}

export const StoreWorkflowUseCase = UseCase.createImplementation({
    implementation: StoreWorkflowUseCaseImpl,
    dependencies: [
        WorkflowRepository,
        EventPublisher,
        IdentityContext,
        ListUsersUseCase,
        StepTypeRegistryService,
        WorkflowModelParserService,
        FeatureFlags,
        ReviewTeamLoader
    ]
});
