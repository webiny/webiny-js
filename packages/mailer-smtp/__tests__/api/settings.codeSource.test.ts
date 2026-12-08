import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { createContextHandler } from "./contextHandler";
import { createGraphQLHandler } from "./graphQLHandler";
import { GetSettingsUseCase } from "@webiny/api-mailer";
import { SaveSettingsUseCase } from "@webiny/api-mailer";
import { SendMailUseCase } from "@webiny/api-mailer/features/SendMail/abstractions.js";
import { registerCodeSmtpSettings } from "./helpers/registerCodeSmtpSettings";
import type { TransportSendData } from "@webiny/api-mailer/types.js";

vi.mock("nodemailer", () => {
    return {
        default: {
            createTransport: () => {
                return {
                    sendMail: async (params: TransportSendData) => {
                        return {
                            envelope: "envelope",
                            messageId: "123",
                            accepted: [params.to],
                            rejected: [],
                            pending: [],
                            response: "ok"
                        };
                    }
                };
            }
        }
    };
});

const codeSettings = {
    host: "code-host.webiny",
    port: 587,
    secure: false,
    user: "code-user",
    password: "code-password",
    from: "code-from@example.com",
    replyTo: "code-reply@example.com"
};

describe("Mailer settings — code source end-to-end", () => {
    it("getSettings returns code-sourced data and source='code'", async () => {
        const { handle } = createContextHandler({
            plugins: [registerCodeSmtpSettings(codeSettings)]
        });
        const context = await handle();

        const getSettings = context.container.resolve(GetSettingsUseCase);
        const result = await getSettings.execute("Mailer/SmtpTransport");

        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { password: _password, ...withoutPassword } = codeSettings;
        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual({
            settings: { ...withoutPassword, secure: false },
            source: "code"
        });
    });

    it("saveSettings fails with SettingsLockedByCode when code settings exist", async () => {
        const { handle } = createContextHandler({
            plugins: [registerCodeSmtpSettings(codeSettings)]
        });
        const context = await handle();

        const saveSettings = context.container.resolve(SaveSettingsUseCase);
        const result = await saveSettings.execute("Mailer/SmtpTransport", {
            host: "ignored.webiny",
            user: "ignored",
            password: "ignored",
            from: "ignored@example.com"
        });

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("Mailer/Settings/LockedByCode");
    });

    it("sendMail succeeds using code-sourced SMTP settings", async () => {
        const { handle } = createContextHandler({
            plugins: [registerCodeSmtpSettings(codeSettings)]
        });
        const context = await handle();

        const sendMail = context.container.resolve(SendMailUseCase);
        const result = await sendMail.execute({
            to: ["to@example.com"],
            cc: [],
            bcc: [],
            from: "from@example.com",
            subject: "Hello",
            text: "Body"
        });

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual({
            result: "ok",
            error: null
        });
    });

    it("GraphQL getSettings returns source=code with the password stripped", async () => {
        const handler = createGraphQLHandler({
            plugins: [registerCodeSmtpSettings(codeSettings)]
        });

        const [response] = await handler.getSettings();

        expect(response).toEqual({
            data: {
                mailer: {
                    getSettings: {
                        data: {
                            host: codeSettings.host,
                            port: codeSettings.port,
                            secure: codeSettings.secure,
                            user: codeSettings.user,
                            from: codeSettings.from,
                            replyTo: codeSettings.replyTo,
                            source: "code"
                        },
                        error: null
                    }
                }
            }
        });
    });

    it("GraphQL saveSettings is rejected with Mailer/Settings/LockedByCode", async () => {
        const handler = createGraphQLHandler({
            plugins: [registerCodeSmtpSettings(codeSettings)]
        });

        const [response] = await handler.saveSettings({
            data: {
                host: "ignored.webiny",
                user: "ignored",
                password: "ignored",
                from: "ignored@example.com"
            }
        });

        expect(response).toEqual({
            data: {
                mailer: {
                    saveSettings: {
                        data: null,
                        error: {
                            code: "Mailer/Settings/LockedByCode",
                            message:
                                "Mailer settings are managed by code and cannot be saved via the API.",
                            data: null
                        }
                    }
                }
            }
        });
    });
});
