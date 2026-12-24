import type { IdentifierState } from "./IdentifierState.js";

export class IdentifierAlert {
    private constructor(public readonly message: string | null) {}

    public static from(error: string | null, state: IdentifierState): IdentifierAlert {
        if (error !== null) {
            return new IdentifierAlert(error);
        }
        if (state.kind === "error") {
            return new IdentifierAlert(state.message);
        }
        return new IdentifierAlert(null);
    }
}
