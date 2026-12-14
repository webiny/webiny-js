import type { WorkflowsForcePublishScopeData } from "./WorkflowsForcePublishScopeData.js";

// One app's part of a `forcePublish` permission: the targets it covers.
export class ForcePublishScope {
    // Matches every target of the scope's app.
    private static readonly ALL_TARGETS = "*";

    private constructor(private readonly data: WorkflowsForcePublishScopeData) {}

    public static from(data: WorkflowsForcePublishScopeData): ForcePublishScope {
        return new ForcePublishScope(data);
    }

    /*
     * Whether the scope covers a namespace (`<app>.<target>`, for example `cms.article`). The app
     * must match whole, so `cm` never matches `cms.article`.
     */
    public matches(namespace: string): boolean {
        const prefix = `${this.data.app}.`;
        if (!namespace.startsWith(prefix)) {
            return false;
        }
        const target = namespace.slice(prefix.length);
        const { targets } = this.data;
        return targets.includes(ForcePublishScope.ALL_TARGETS) || targets.includes(target);
    }
}
