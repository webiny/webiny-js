export interface WorkerSettings {
    variables: Record<string, string>;
    // For the Worker's secrets: anyone who can open the Worker can read its variables.
    secrets: Record<string, string>;
}
