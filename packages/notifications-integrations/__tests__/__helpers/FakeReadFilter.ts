import { ReviewRecipientReadFilter } from "@webiny/api-workflows/features/notifications/ReviewRecipientReadFilter/index.js";
import { SECRET } from "./secret.js";

/** Lets the users in `readable` read the content; throws when `mode` is "throw". */
export class FakeReadFilter implements ReviewRecipientReadFilter.Interface {
    public readonly readable: Set<string>;
    public readonly calls: ReviewRecipientReadFilter.Params[] = [];
    public mode: "ok" | "throw" = "ok";

    public constructor(readableIds: string[]) {
        this.readable = new Set<string>(readableIds);
    }

    public async filter(
        params: ReviewRecipientReadFilter.Params
    ): Promise<ReviewRecipientReadFilter.User[]> {
        this.calls.push(params);
        if (this.mode === "throw") {
            throw new Error(`The read filter crashed ${SECRET}.`);
        }
        return params.recipientIds
            .filter(id => this.readable.has(id))
            .map(id => ({ id, email: `${id}@webiny.test`, displayName: id, teams: [] }));
    }
}
