import { ReviewRecipientReadFilter } from "~/api/features/notifications/ReviewRecipientReadFilter/index.js";
import { SECRET } from "./secret.js";

export class ThrowingReadFilter implements ReviewRecipientReadFilter.Interface {
    public async filter(): Promise<ReviewRecipientReadFilter.User[]> {
        throw new Error(`The read filter crashed ${SECRET}.`);
    }
}
