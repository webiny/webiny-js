import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { SendTestMailFeature } from "~/features/sendTestMail/feature.js";

const setup = (respond: () => unknown) => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
    SendTestMailFeature.register(container);
    return SendTestMailFeature.resolve(container);
};

describe("SendTestMailUseCase", () => {
    it("succeeds when the API accepts the test email", async () => {
        const { useCase } = setup(() => ({
            mailer: { sendTestMail: { data: true, error: null } }
        }));

        const result = await useCase.execute("admin@webiny.com");

        expect(result.isOk()).toBe(true);
    });

    it("fails with the API's error when no transport is configured", async () => {
        const { useCase } = setup(() => ({
            mailer: {
                sendTestMail: {
                    data: null,
                    error: {
                        code: "Mailer/SendTestMail/NotConfigured",
                        message: "No mail transport is configured, so there is nothing to test.",
                        data: null
                    }
                }
            }
        }));

        const result = await useCase.execute("admin@webiny.com");

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.is("Mailer/SendTestMail/NotConfigured")).toBe(true);
        expect(result.error.message).toBe(
            "No mail transport is configured, so there is nothing to test."
        );
    });

    it("keeps the data of an error the transport returned", async () => {
        const { useCase } = setup(() => ({
            mailer: {
                sendTestMail: {
                    data: null,
                    error: {
                        code: "Mailer/MailerService/TransportSendError",
                        message: "connect ETIMEDOUT",
                        data: { transport: "smtp" }
                    }
                }
            }
        }));

        const result = await useCase.execute("admin@webiny.com");

        expect(result.error.is("Mailer/MailerService/TransportSendError")).toBe(true);
        expect(result.error.data).toEqual({ transport: "smtp" });
    });
});
