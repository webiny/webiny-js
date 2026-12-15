import { NotificationTransport } from "~/api/features/notifications/NotificationTransport/index.js";

export interface SentTransportMessage {
    users: NotificationTransport.User[];
    message: NotificationTransport.Message;
}

export class RecordingNotificationTransport implements NotificationTransport.Interface {
    public readonly title: string;
    public readonly sent: SentTransportMessage[] = [];
    public mode: "ok" | "throw" = "ok";
    public failureMessage = "The transport failed.";

    public constructor(
        public readonly id: string,
        private readonly order: string[] = []
    ) {
        this.title = id;
    }

    public async send(params: NotificationTransport.SendParams): Promise<void> {
        this.order.push(this.id);
        this.sent.push({ users: structuredClone(params.users), message: { ...params.message } });
        if (this.mode === "throw") {
            throw Object.assign(new Error(this.failureMessage), { code: "TRANSPORT_FAILED" });
        }
    }
}
