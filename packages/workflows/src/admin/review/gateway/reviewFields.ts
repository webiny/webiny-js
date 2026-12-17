const ACTOR_FIELDS = `
    type
    id
    displayName
    identityType
`;

export const ERROR_FIELDS = `
    code
    message
    data
`;

export const REVIEW_FIELDS = `
    id
    workflowId
    model
    targetId
    targetRevisionId
    title
    isActive
    state
    currentStepId
    currentStepState
    currentStepType
    currentOwnerId
    currentCandidateTeamIds
    targetContext {
        folder {
            id
            type
        }
        modelId
        contentTypeName
        title
        author {
            id
            displayName
        }
    }
    workflow {
        name
        models
    }
    steps {
        id
        title
        color
        description
        type
        typeTitle
        state
        owner {
            ${ACTOR_FIELDS}
        }
        comment
        pickedUserId
        candidateTeamIds
        candidateTeams {
            id
            name
        }
        assignmentSource
        assignment {
            source
            ruleId
            reason
            by {
                ${ACTOR_FIELDS}
            }
        }
        reachedOn
        startedOn
        finishedOn
        taskId
        runs {
            taskId
            startedOn
            finishedOn
            outcome
            reason
        }
        issues {
            fieldPath
            severity
            message
            suggestion
        }
    }
    createdBy {
        ${ACTOR_FIELDS}
    }
    cancelledBy {
        ${ACTOR_FIELDS}
    }
    overriddenBy {
        ${ACTOR_FIELDS}
    }
    overriddenOn
    createdOn
    savedOn
    lastChangedOn
`;

export const REVIEW_ASSIGNMENT_FIELDS = `
    assignments {
        id
        kind
        userId
        userDisplayName
        assignedOn
        source
        ruleId
        by {
            ${ACTOR_FIELDS}
        }
        reason
    }
`;

const VIEWER_FLAGS_FIELDS = `
    canStart
    canTakeOver
    canApprove
    canReject
    canCancel
    canReassign
    canRestart
`;

export const REVIEW_WITH_FLAGS_FIELDS = `
    review {
        ${REVIEW_FIELDS}
    }
    flags {
        ${VIEWER_FLAGS_FIELDS}
    }
`;

export const REVIEW_WITH_FLAGS_AND_ASSIGNMENT_FIELDS = `
    review {
        ${REVIEW_FIELDS}
        steps {
            ${REVIEW_ASSIGNMENT_FIELDS}
        }
    }
    flags {
        ${VIEWER_FLAGS_FIELDS}
    }
`;

export const WORKFLOW_FIELDS = `
    id
    name
    models
    steps {
        id
        title
        color
        description
        type
        typeTitle
        config
        candidateTeams {
            id
            name
        }
    }
`;

export const STEP_CANDIDATE_FIELDS = `
    id
    displayName
    excluded
    excludedReason
    teams
`;

export const STEP_RUN_INFO_FIELDS = `
    taskId
    status
    startedOn
    finishedOn
    iterations
    outcome
    reason
`;

export const BLOCKING_REVIEW_FIELDS = `
    reviewId
    model
    targetId
    targetRevisionId
    title
    stepPosition
    stepCount
    stepName
`;

export const REVIEW_SYSTEM_WORKFLOW_SELECTION = "workflowId reviewState stepId stepName stepState";
