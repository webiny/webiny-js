export const STEP_FORM_RENDERER = {
    colour: "workflowStepColour",
    teams: "workflowTeamsPicker",
    transports: "workflowTransports",
    automations: "workflowAutomationCards",
    aiModel: "workflowAiModel",
    aiTools: "workflowAiTools",
    assignmentStrategy: "workflowAssignmentStrategy",
    requesterPick: "workflowRequesterPick",
    routingRules: "workflowRoutingRules",
    userPicker: "workflowUserPicker",
    folderPicker: "workflowFolderPicker",
    testRouting: "workflowTestRouting",
    stepTabs: "workflowStepTabs"
} as const;

declare module "@webiny/app-admin/features/formModel/abstractions.js" {
    interface IFieldRendererRegistry {
        workflowStepColour: { fieldType: "text"; settings: undefined };
        workflowTeamsPicker: { fieldType: "text"; settings: undefined };
        workflowTransports: { fieldType: "text"; settings: undefined };
        workflowAutomationCards: { fieldType: "text"; settings: undefined };
        workflowAiModel: { fieldType: "text"; settings: undefined };
        workflowAiTools: { fieldType: "text"; settings: undefined };
        workflowAssignmentStrategy: { fieldType: "text"; settings: undefined };
        workflowRequesterPick: { fieldType: "boolean"; settings: undefined };
        workflowRoutingRules: { fieldType: "permissions"; settings: undefined };
        workflowUserPicker: { fieldType: "text"; settings: undefined };
        workflowFolderPicker: { fieldType: "text"; settings: undefined };
    }
}
