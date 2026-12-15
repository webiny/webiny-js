export const EDITOR_WORKFLOW_FIELDS = `
    id
    name
    models
    steps {
        id
        title
        color
        description
        type
        notifications {
            id
        }
        config
    }
    createdOn
    savedOn
    createdBy {
        id
        displayName
    }
    savedBy {
        id
        displayName
    }
`;

export const EDITOR_STEP_TYPE_FIELDS = `
    type
    title
    available
    unavailableReason
    configSchema
`;

export const EDITOR_AUTOMATION_DEFINITION_FIELDS = `
    id
    name
    models
    settingsSchema
    keySetting
`;

export const EDITOR_NOTIFICATION_TRANSPORT_FIELDS = `
    id
    title
    description
`;

export const EDITOR_TEAM_LIST_FIELDS = `
    teams {
        id
        name
        memberCount
    }
    missingIds
`;

export const EDITOR_USER_LIST_FIELDS = `
    users {
        id
        displayName
        teamIds
        teams {
            id
            name
        }
    }
    missingIds
`;

export const EDITOR_ROUTING_INSPECTION_FIELDS = `
    owner {
        id
        displayName
    }
    source
    ruleId
    strategy
    narrowedTeamId
    candidateIds
    candidateCount
    trace {
        ruleId
        outcome
        reason
        failedConditions
    }
    skipped {
        userId
        displayName
        reason
    }
`;

export const EDITOR_AI_MODEL_FIELDS = `
    id
    name
    providerId
    providerName
`;

export const EDITOR_AI_TOOL_FIELDS = `
    name
    label
    summary
    changesContent
`;
