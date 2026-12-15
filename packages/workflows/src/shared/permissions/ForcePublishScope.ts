import type { WorkflowsForcePublishScopeData } from "./WorkflowsForcePublishScopeData.js";

export class ForcePublishScope {
    private static readonly ALL_TARGETS = "*";

    private constructor(private readonly data: WorkflowsForcePublishScopeData) {}

    public static from(data: WorkflowsForcePublishScopeData): ForcePublishScope {
        return new ForcePublishScope(data);
    }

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
