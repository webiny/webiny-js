import { createAbstraction } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import type { TransportSendData } from "~/types.js";
import type { TransportSendResponse } from "~/types.js";
import { NoTransportAvailableError } from "./errors.js";
import { TransportCreateError } from "./errors.js";
import { TransportSendError } from "./errors.js";

export interface IMailerServiceErrors {
    noTransport: NoTransportAvailableError;
    transportCreate: TransportCreateError;
    transportSend: TransportSendError;
}

type MailerServiceError = IMailerServiceErrors[keyof IMailerServiceErrors];

export interface IMailerService {
    sendMail<T = any>(
        data: TransportSendData
    ): Promise<Result<TransportSendResponse<T>, MailerServiceError>>;

    /** Whether a transport is set up. Outside api-mailer, ask `IsMailerConfiguredUseCase`. */
    isConfigured(): Promise<boolean>;
}

export const MailerService = createAbstraction<IMailerService>("MailerService");

export namespace MailerService {
    export type Interface = IMailerService;
    export type Return<T = any> = Promise<Result<TransportSendResponse<T>, MailerServiceError>>;
    export type Error = MailerServiceError;
}
