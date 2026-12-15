import type { WorkflowsPermissionSet } from "~/shared/permissions/WorkflowsPermissionSet.js";
import type { StepCandidate } from "./types.js";

export class StepCandidates {
    // The step candidates one viewer may see (D89, D97, R120). `editor` and `reassign` (full
    // access sets both) see why a person is excluded; everyone else sees only that they are,
    // because an exclusion's reason is personal. Order is kept.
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
