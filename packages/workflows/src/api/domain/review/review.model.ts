import { ModelFactory } from "@webiny/api-headless-cms/features/modelBuilder/index.js";
import { REVIEW_MODEL_ID } from "~/api/constants.js";

/**
 * Private model for reviews (spec 4.2). Current-step fields are top-level so lists and least-loaded
 * can query them (D19); `targetContext` is an object field so it stays filterable (the lists
 * hide unreadable targets with the app's read predicate, R94).
 * The requester is stored as `requester` because `createdBy` is a reserved CMS field id.
 */
class ReviewModelImpl implements ModelFactory.Interface {
    public async execute(builder: ModelFactory.Builder) {
        return [
            builder
                .private({
                    modelId: REVIEW_MODEL_ID,
                    name: "Workflow Review",
                    lifecycleEvents: false
                })
                .fields(fields => ({
                    workflowId: fields.text().label("Workflow ID"),
                    model: fields.text().label("Model"),
                    targetId: fields.text().label("Target ID"),
                    targetRevisionId: fields.text().label("Target revision ID"),
                    title: fields.text().label("Title"),
                    // Storage only (B2 design 2): the trimmed, lower-cased title the lists sort by.
                    titleSortKey: fields.text().label("Title sort key"),
                    isActive: fields.boolean().label("Is active"),
                    state: fields.text().label("State"),
                    currentStepId: fields.text().label("Current step ID"),
                    currentStepState: fields.text().label("Current step state"),
                    currentStepType: fields.text().label("Current step type"),
                    currentOwnerId: fields.text().label("Current owner ID"),
                    currentCandidateTeamIds: fields
                        .text()
                        .label("Current candidate team IDs")
                        .list(),
                    targetContext: fields
                        .object()
                        .label("Target context")
                        .fields(contextFields => ({
                            folder: contextFields
                                .object()
                                .label("Folder")
                                .fields(folderFields => ({
                                    id: folderFields.text().label("ID"),
                                    type: folderFields.text().label("Type")
                                })),
                            modelId: contextFields.text().label("Model ID"),
                            title: contextFields.text().label("Title"),
                            contentTypeName: contextFields.text().label("Content type name"),
                            author: contextFields
                                .object()
                                .label("Author")
                                .fields(authorFields => ({
                                    id: authorFields.text().label("ID"),
                                    displayName: authorFields.text().label("Display name")
                                }))
                        })),
                    workflow: fields
                        .object()
                        .label("Workflow")
                        .fields(workflowFields => ({
                            name: workflowFields.text().label("Name"),
                            models: workflowFields.text().label("Models").list()
                        })),
                    steps: fields
                        .object()
                        .label("Steps")
                        .list()
                        .fields(stepFields => ({
                            id: stepFields.text().label("ID"),
                            title: stepFields.text().label("Title"),
                            color: stepFields.text().label("Color"),
                            description: stepFields.longText().label("Description"),
                            type: stepFields.text().label("Type"),
                            notifications: stepFields
                                .object()
                                .label("Notifications")
                                .list()
                                .fields(notificationFields => ({
                                    id: notificationFields.text().label("ID")
                                })),
                            config: stepFields.json().label("Config"),
                            state: stepFields.text().label("State"),
                            owner: stepFields
                                .object()
                                .label("Owner")
                                .fields(ownerFields => ({
                                    type: ownerFields.text().label("Type"),
                                    id: ownerFields.text().label("ID"),
                                    displayName: ownerFields.text().label("Display name"),
                                    identityType: ownerFields.text().label("Identity type")
                                })),
                            comment: stepFields.longText().label("Comment"),
                            pickedUserId: stepFields.text().label("Picked user ID"),
                            candidateTeamIds: stepFields.text().label("Candidate team IDs").list(),
                            assignmentSource: stepFields.text().label("Assignment source"),
                            assignment: stepFields
                                .object()
                                .label("Assignment")
                                .fields(assignmentFields => ({
                                    source: assignmentFields.text().label("Source"),
                                    ruleId: assignmentFields.text().label("Rule ID"),
                                    reason: assignmentFields.longText().label("Reason"),
                                    by: assignmentFields
                                        .object()
                                        .label("By")
                                        .fields(byFields => ({
                                            type: byFields.text().label("Type"),
                                            id: byFields.text().label("ID"),
                                            displayName: byFields.text().label("Display name"),
                                            identityType: byFields.text().label("Identity type")
                                        }))
                                })),
                            reachedOn: stepFields.datetime().label("Reached on").withoutTimezone(),
                            startedOn: stepFields.datetime().label("Started on").withoutTimezone(),
                            finishedOn: stepFields
                                .datetime()
                                .label("Finished on")
                                .withoutTimezone(),
                            taskId: stepFields.text().label("Task ID"),
                            runs: stepFields
                                .object()
                                .label("Runs")
                                .list()
                                .fields(runFields => ({
                                    taskId: runFields.text().label("Task ID"),
                                    startedOn: runFields
                                        .datetime()
                                        .label("Started on")
                                        .withoutTimezone(),
                                    finishedOn: runFields
                                        .datetime()
                                        .label("Finished on")
                                        .withoutTimezone(),
                                    outcome: runFields.text().label("Outcome"),
                                    reason: runFields.longText().label("Reason")
                                })),
                            issues: stepFields
                                .object()
                                .label("Issues")
                                .list()
                                .fields(issueFields => ({
                                    fieldPath: issueFields.text().label("Field path"),
                                    severity: issueFields.text().label("Severity"),
                                    message: issueFields.longText().label("Message"),
                                    suggestion: issueFields.longText().label("Suggestion")
                                }))
                        })),
                    requester: fields
                        .object()
                        .label("Requester")
                        .fields(requesterFields => ({
                            type: requesterFields.text().label("Type"),
                            id: requesterFields.text().label("ID"),
                            displayName: requesterFields.text().label("Display name"),
                            identityType: requesterFields.text().label("Identity type")
                        })),
                    cancelledBy: fields
                        .object()
                        .label("Cancelled by")
                        .fields(cancelledByFields => ({
                            type: cancelledByFields.text().label("Type"),
                            id: cancelledByFields.text().label("ID"),
                            displayName: cancelledByFields.text().label("Display name"),
                            identityType: cancelledByFields.text().label("Identity type")
                        })),
                    overriddenBy: fields
                        .object()
                        .label("Overridden by")
                        .fields(overriddenByFields => ({
                            type: overriddenByFields.text().label("Type"),
                            id: overriddenByFields.text().label("ID"),
                            displayName: overriddenByFields.text().label("Display name"),
                            identityType: overriddenByFields.text().label("Identity type")
                        })),
                    overriddenOn: fields.datetime().label("Overridden on").withoutTimezone(),
                    lastChangedOn: fields.datetime().label("Last changed on").withoutTimezone()
                }))
        ];
    }
}

export const ReviewModel = ModelFactory.createImplementation({
    implementation: ReviewModelImpl,
    dependencies: []
});
