import { BaseError } from "@webiny/feature/api";

export class FakeWebsocketFailure extends BaseError {
    override readonly code = "Websocket/Service/Error" as const;

    public constructor(message: string) {
        super({ message });
    }
}
