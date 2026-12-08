import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { GetSettingsFeature } from "~/admin/features/getSettings/feature.js";
import { GetSettingsRepository } from "~/admin/features/getSettings/abstractions.js";
import { SaveSettingsFeature } from "~/admin/features/saveSettings/feature.js";

const createContainer = (respond: () => unknown) => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
    GetSettingsFeature.register(container);
    SaveSettingsFeature.register(container);
    return container;
};

const stored = {
    host: "smtp.webiny.com",
    port: 587,
    user: "user",
    from: "a@webiny.com",
    replyTo: null,
    source: "storage"
};

describe("SMTP settings use cases", () => {
    it("GetSettings returns the stored settings", async () => {
        const container = createContainer(() => ({
            mailer: { getSettings: { data: stored, error: null } }
        }));
        const { useCase } = GetSettingsFeature.resolve(container);

        const result = await useCase.execute();

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual(stored);
        expect(container.resolve(GetSettingsRepository).settings).toEqual(stored);
    });

    it("GetSettings returns empty settings when nothing is saved yet", async () => {
        const container = createContainer(() => ({
            mailer: { getSettings: { data: null, error: null } }
        }));
        const { useCase } = GetSettingsFeature.resolve(container);

        const result = await useCase.execute();

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual({ host: "", user: "", from: "", source: null });
    });

    it("GetSettings fails with the API's error, code unchanged", async () => {
        const container = createContainer(() => ({
            mailer: {
                getSettings: {
                    data: null,
                    error: {
                        code: "Mailer/Settings/NotAuthorized",
                        message: "Not allowed to read the mailer settings.",
                        data: null
                    }
                }
            }
        }));
        const { useCase } = GetSettingsFeature.resolve(container);

        const result = await useCase.execute();

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.is("Mailer/Settings/NotAuthorized")).toBe(true);
        expect(result.error.message).toBe("Not allowed to read the mailer settings.");
    });

    it("SaveSettings returns what was stored and updates the loaded settings", async () => {
        const container = createContainer(() => ({
            mailer: { saveSettings: { data: stored, error: null } }
        }));
        const { useCase } = SaveSettingsFeature.resolve(container);

        const result = await useCase.execute({
            host: "smtp.webiny.com",
            user: "user",
            from: "a@webiny.com"
        });

        expect(result.value).toEqual(stored);
        expect(container.resolve(GetSettingsRepository).settings).toEqual(stored);
    });

    it("SaveSettings fails with the API's validation errors and keeps the loaded settings", async () => {
        const errors = [{ code: "invalid_string", message: "Invalid email", path: ["from"] }];
        const container = createContainer(() => ({
            mailer: {
                saveSettings: {
                    data: null,
                    error: {
                        code: "Mailer/Settings/Validation",
                        message: "Settings validation failed.",
                        data: { errors }
                    }
                }
            }
        }));
        const { useCase } = SaveSettingsFeature.resolve(container);

        const result = await useCase.execute({ host: "h", user: "u", from: "not-an-email" });

        expect(result.isFail()).toBe(true);
        const error = result.error;
        if (!error.is("Mailer/Settings/Validation")) {
            throw new Error("Expected the validation error.");
        }
        // Narrowed to `MailerSettingsValidationError`: `data` is typed.
        expect(error.data.errors).toEqual(errors);
        expect(container.resolve(GetSettingsRepository).settings).toBeNull();
    });
});
