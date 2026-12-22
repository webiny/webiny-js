export class AutomationScope {
    private static readonly WILDCARD_SUFFIX = ".*";

    private constructor(private readonly models: string[]) {}

    public static from(models: string[]): AutomationScope {
        return new AutomationScope(models);
    }

    public covers(workflowModels: string[]): boolean {
        if (workflowModels.length === 0) {
            return false;
        }
        return workflowModels.every(workflowModel => {
            return this.models.some(model => {
                return AutomationScope.coversModel(model, workflowModel);
            });
        });
    }

    private static coversModel(automationModel: string, workflowModel: string): boolean {
        if (automationModel === "*") {
            return true;
        }
        if (
            automationModel.endsWith(AutomationScope.WILDCARD_SUFFIX) &&
            automationModel.length > AutomationScope.WILDCARD_SUFFIX.length
        ) {
            const prefix = automationModel.slice(0, -1);
            return workflowModel.startsWith(prefix) && workflowModel.length > prefix.length;
        }
        return automationModel === workflowModel;
    }
}
