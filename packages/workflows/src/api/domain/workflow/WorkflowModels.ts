// Whether a namespace id belongs to the app, e.g. `cms.<modelId>` or `wb.page`.
export type AppNamespacePredicate = (model: string) => boolean;

export class WorkflowModels {
    private constructor(private readonly models: string[]) {}

    static from(models: string[]): WorkflowModels {
        return new WorkflowModels(models);
    }

    // Every model is one of the app's namespaces; an empty list is left to the engine's
    // validation.
    belongTo(isAppNamespace: AppNamespacePredicate): boolean {
        return this.models.every(isAppNamespace);
    }

    // A stored workflow of the app: bound to at least one model, all of them the app's.
    isAppWorkflow(isAppNamespace: AppNamespacePredicate): boolean {
        return this.models.length > 0 && this.belongTo(isAppNamespace);
    }
}
