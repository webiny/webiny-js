import type { Hook } from "@webiny/data-pipeline";
import type { CopyTarget } from "./CopyTarget.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";

/*
 * Deletes what an earlier copy wrote, before anything is copied. In the opposite order: the logins, for
 * example, are found by the users that were copied before them.
 */
export class ClearTarget implements Hook.BeforeInterface {
    private readonly waiting: TenantDataKind[];
    private isOpen = false;

    public constructor(
        private readonly target: CopyTarget,
        kindsInCopyOrder: TenantDataKind[]
    ) {
        this.waiting = [...kindsInCopyOrder].reverse();
    }

    /*
     * Ends after a part that leaves more to delete. If the copy stops there, the next one starts over: it
     * passes the kinds that are empty by then, so it always gets further.
     */
    public async run(): Promise<void | "repeat"> {
        // First, so that nothing of an earlier copy can write any more.
        if (!this.isOpen) {
            const { hasMore } = await this.target.open();
            if (hasMore) {
                return "repeat";
            }
            this.isOpen = true;
        }
        while (this.waiting.length > 0) {
            const { hasMore } = await this.target.clear(this.waiting[0]);
            if (hasMore) {
                return "repeat";
            }
            this.waiting.shift();
        }
        return undefined;
    }
}
