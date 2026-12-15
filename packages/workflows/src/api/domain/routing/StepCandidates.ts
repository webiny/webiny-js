import type { WorkflowsPermissionSet } from "~/shared/permissions/WorkflowsPermissionSet.js";
import type { StepCandidate } from "./types.js";

export class StepCandidates {
    static redact(
        candidates: StepCandidate[],
        permissions: WorkflowsPermissionSet
    ): StepCandidate[] {
        if (permissions.editor || permissions.reassign) {
            return candidates.map(candidate => ({ ...candidate }));
        }
        return candidates.map(candidate => ({ ...candidate, excludedReason: null }));
    }
}
