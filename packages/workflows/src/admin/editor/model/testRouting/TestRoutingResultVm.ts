export type TestRoutingTag = "Matched" | "Not matched" | "Skipped";

export interface TestRoutingRowVm {
    ruleId: string;
    tag: TestRoutingTag;
    label: string;
    reason: string;
}

export interface TestRoutingSkippedVm {
    name: string;
    reason: string;
}

export interface TestRoutingResultVm {
    ownerLabel: string;
    ownerIcon: "person" | "groups";
    reason: string;
    trace: TestRoutingRowVm[];
    strategyLine: string;
    skipped: TestRoutingSkippedVm[];
}
