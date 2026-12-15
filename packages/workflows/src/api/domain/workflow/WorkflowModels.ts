export type AppNamespacePredicate = (model: string) => boolean;

export class WorkflowModels {
    private constructor(private readonly models: string[]) {}

    static from(models: string[]): WorkflowModels {
        return new WorkflowModels(models);
    }

    belongTo(isAppNamespace: AppNamespacePredicate): boolean {
        return this.models.every(isAppNamespace);
    }

    isAppWorkflow(isAppNamespace: AppNamespacePredicate): boolean {
        return this.models.length > 0 && this.belongTo(isAppNamespace);
    }
}
