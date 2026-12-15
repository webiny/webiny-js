export interface FingerprintChange {
    part: "nodeTypes" | "nodeFields" | "settings" | "contributions";
    names: string[];
}
