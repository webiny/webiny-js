/* Where claims are in the global key-value store, apart from everyone's records. */
export class TaskClaimKeys {
    static readonly SCOPE = "background-tasks/claims";

    static claim(tenant: string, taskId: string): string {
        return `${tenant}/${taskId}`;
    }

    /* The collection of a tenant's tasks that are running right now. */
    static running(tenant: string): string {
        return `running/${tenant}`;
    }
}
