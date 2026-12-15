import type { StepCandidate } from "~/admin/review/domain/types.js";
import type { ReviewerPickerOptionVm } from "./abstractions.js";

export class ReviewerPickerOptions {
    /*
     * The picker options (R209, R230): the current owner noted "Current owner", excluded people noted
     * "Unavailable[: reason]" (the reason only when the server sent it, D97), both disabled. Pure.
     */
    static of(
        candidates: StepCandidate[],
        currentOwnerId: string | null
    ): ReviewerPickerOptionVm[] {
        return candidates.map(candidate => {
            let note: string | null = null;
            if (candidate.id === currentOwnerId) {
                note = "Current owner";
            } else if (candidate.excluded) {
                note = "Unavailable";
                if (candidate.excludedReason) {
                    note = `Unavailable: ${candidate.excludedReason}`;
                }
            }
            return {
                label: candidate.displayName,
                value: candidate.id,
                disabled: note !== null,
                teams: candidate.teamNames.join(", "),
                note
            };
        });
    }
}
