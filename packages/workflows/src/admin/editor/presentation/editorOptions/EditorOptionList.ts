import type { Result } from "@webiny/feature/admin";
import type { OptionList } from "./abstractions.js";
import type { OptionListStatus } from "./abstractions.js";

export class EditorOptionList {
    public static create<T>(status: OptionListStatus): OptionList<T> {
        return { status, items: [] };
    }

    public static fromResult<T>(result: Result<T[], unknown>): OptionList<T> {
        if (result.isOk()) {
            return { status: "ready", items: result.value };
        }
        return { status: "failed", items: [] };
    }
}
