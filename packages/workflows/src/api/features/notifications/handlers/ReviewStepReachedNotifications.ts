import { ErrorLogFields } from "~/api/features/notifications/shared/ErrorLogFields.js";
import { NotificationRecipients } from "~/api/domain/notifications/NotificationRecipients.js";
import { NotificationMessages } from "~/api/domain/notifications/NotificationMessages.js";
import { ReviewActor } from "~/api/domain/review/ReviewActor.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import type { ReviewFact } from "~/api/domain/review/facts.js";
import { ReviewNotificationHandler } from "~/api/features/notifications/ReviewNotificationHandler/index.js";
import { NotificationRecipientService } from "~/api/features/notifications/NotificationRecipientService/abstractions.js";
import { ReviewNotifierService } from "~/api/features/notifications/ReviewNotifierService/abstractions.js";
import { ListReviewCandidateTeamsUseCase } from "~/api/features/review/ListReviewCandidateTeams/index.js";

/**
 * Tells the owner of a reached step that it is theirs, or the pool that a step is waiting (R181,
 * R183). AI and automation owners are never told (D58). Catches everything (R182, R87).
 */
class ReviewStepReachedNotificationsImpl implements ReviewNotificationHandler.Interface {
    public constructor(
        private notifier: ReviewNotifierService.Interface,
        private recipients: NotificationRecipientService.Interface,
        private listCandidateTeams: ListReviewCandidateTeamsUseCase.Interface,
        private logger: Logger.Interface
    ) {}

    public canHandle(fact: ReviewFact): boolean {
        return fact.type === "stepReached";
    }

    public async handle({ review, fact }: ReviewNotificationHandler.Params): Promise<void> {
        if (fact.type !== "stepReached") {
            return;
        }
        try {
            if (fact.owner && fact.owner.type !== "user") {
                return;
            }

            const step = review.steps.find(item => item.id === fact.change.stepId);
            if (!step) {
                this.logger.error(
                    { reviewId: review.id, stepId: fact.change.stepId },
                    "Could not find the step for a workflow notification."
                );
                return;
            }

            if (fact.owner) {
                const recipients = ReviewActor.from(fact.actor).withoutSelf([
                    { id: fact.owner.id, displayName: fact.owner.displayName }
                ]);
                if (recipients.length === 0) {
                    return;
                }
                await this.notifier.notify({
                    review,
                    stepId: step.id,
                    event: "assigned",
                    deliveries: [
                        {
                            recipients,
                            message: NotificationMessages.assigned({
                                contentTitle: review.title,
                                stepTitle: step.title,
                                reason: NotificationMessages.assignmentReason(
                                    fact.assignment?.source,
                                    ReviewActor.from(review.createdBy).nameIn(step.title)
                                ),
                                reassignedBy: null
                            })
                        }
                    ]
                });
                return;
            }

            const pool = await this.recipients.listPool({
                review,
                stepId: step.id,
                now: new Date(fact.occurredOn)
            });
            if (pool.isFail()) {
                // The recipient service wraps every lookup error: code and name only (R196).
                this.logger.error(
                    {
                        ...ErrorLogFields.from(pool.error),
                        reviewId: review.id,
                        stepId: step.id
                    },
                    "Could not list the members of the step's teams."
                );
                return;
            }
            const recipients = ReviewActor.from(fact.actor).withoutSelf(pool.value);
            if (recipients.length === 0) {
                return;
            }

            // One lookup for the names of the step's candidate teams. Without names (a failed
            // lookup, which the use case logs, or deleted teams) the text says "the team pool".
            const teamNames = new Map<string, string>();
            try {
                const teams = await this.listCandidateTeams.execute({
                    teamIds: step.candidateTeamIds
                });
                if (teams.isOk()) {
                    for (const team of teams.value) {
                        teamNames.set(team.id, team.name);
                    }
                }
            } catch (error) {
                this.logger.error(
                    { ...ErrorLogFields.from(error), reviewId: review.id, stepId: step.id },
                    "Could not look up the names of the step's teams."
                );
            }

            // One message per distinct text (D158 follow-up): recipients are grouped by their
            // team set, and sets whose names read the same (unknown teams left out) share one.
            const requester = ReviewActor.from(review.createdBy).nameIn(step.title);
            const byNames = new Map<string, ReviewNotifierService.Delivery>();
            for (const group of NotificationRecipients.groupPool(recipients)) {
                const names = NotificationMessages.joinTeamNames(
                    group.teamIds.flatMap(teamId => {
                        const name = teamNames.get(teamId);
                        return name ? [name] : [];
                    })
                );
                const groupRecipients = group.recipients.map(item => {
                    return { id: item.id, displayName: item.displayName };
                });
                const existing = byNames.get(names);
                if (existing) {
                    existing.recipients.push(...groupRecipients);
                    continue;
                }
                byNames.set(names, {
                    recipients: groupRecipients,
                    message: NotificationMessages.poolReached({
                        contentTitle: review.title,
                        stepTitle: step.title,
                        requester,
                        teamNames: names === "" ? null : names
                    })
                });
            }
            await this.notifier.notify({
                review,
                stepId: step.id,
                event: "poolReached",
                deliveries: [...byNames.values()]
            });
        } catch (error) {
            this.logger.error(
                { ...ErrorLogFields.from(error), reviewId: review.id, event: fact.type },
                "A workflow notification handler failed."
            );
        }
    }
}

export const ReviewStepReachedNotifications = ReviewNotificationHandler.createImplementation({
    implementation: ReviewStepReachedNotificationsImpl,
    dependencies: [
        ReviewNotifierService,
        NotificationRecipientService,
        ListReviewCandidateTeamsUseCase,
        Logger
    ]
});
