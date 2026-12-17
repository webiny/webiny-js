export interface SettingsUserName {
    userId: string;
    label: string;
    state: "found" | "deleted" | "unknown";
    teamNames: string[];
}
