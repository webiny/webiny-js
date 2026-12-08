import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { TransportSettingsFeature } from "~/features/transportSettings/feature.js";

const setup = (respond: () => unknown) => {
    const execute = vi.fn(async () => respond());
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute
    } as unknown as MainGraphQLClient.Interface);
    TransportSettingsFeature.register(container);
    return { ...TransportSettingsFeature.resolve(container), execute };
};

const data = {
    transport: "Acme/HttpTransport",
    settings: { from: "a@acme.test" },
    source: "storage"
};

describe("Transport settings", () => {
    it("reads a transport's settings by name", async () => {
        const { getTransportSettings, execute } = setup(() => ({
            mailer: { getTransportSettings: { data, error: null } }
        }));

        const result = await getTransportSettings.execute("Acme/HttpTransport");

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual(data);
        expect(execute).toHaveBeenCalledWith(
            expect.objectContaining({ variables: { transport: "Acme/HttpTransport" } })
        );
    });

    it("returns settings that were never saved as `settings: null`, not as a failure", async () => {
        const unsaved = { transport: "Acme/HttpTransport", settings: null, source: null };
        const { getTransportSettings } = setup(() => ({
            mailer: { getTransportSettings: { data: unsaved, error: null } }
        }));

        const result = await getTransportSettings.execute("Acme/HttpTransport");

        expect(result.value).toEqual(unsaved);
    });

    it("saves a transport's settings and returns what was stored", async () => {
        const { saveTransportSettings, execute } = setup(() => ({
            mailer: { saveTransportSettings: { data, error: null } }
        }));

        const result = await saveTransportSettings.execute({
            transport: "Acme/HttpTransport",
            settings: { from: "a@acme.test", apiKey: "k" }
        });

        expect(result.value).toEqual(data);
        expect(execute).toHaveBeenCalledWith(
            expect.objectContaining({
                variables: {
                    transport: "Acme/HttpTransport",
                    settings: { from: "a@acme.test", apiKey: "k" }
                }
            })
        );
    });

    it("fails with the API's error, code and data unchanged", async () => {
        const errors = [{ code: "invalid_type", message: "Required", path: ["from"] }];
        const { saveTransportSettings } = setup(() => ({
            mailer: {
                saveTransportSettings: {
                    data: null,
                    error: {
                        code: "Mailer/Settings/Validation",
                        message: "Settings validation failed.",
                        data: { errors }
                    }
                }
            }
        }));

        const result = await saveTransportSettings.execute({
            transport: "Acme/HttpTransport",
            settings: {}
        });

        expect(result.isFail()).toBe(true);
        const error = result.error;
        expect(error).toBeInstanceOf(DomainError);
        expect((error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(error.message).toBe("Settings validation failed.");
        if (!error.is("Mailer/Settings/Validation")) {
            throw new Error("Expected the validation error.");
        }
        // Narrowed to `MailerSettingsValidationError`: `data` is typed.
        expect(error.data.errors).toEqual(errors);
    });

    it("fails with the default gateway code when the request fails without one", async () => {
        const { getTransportSettings } = setup(() => {
            throw new Error("Network error: Failed to fetch");
        });

        const result = await getTransportSettings.execute("Acme/HttpTransport");

        expect(result.isFail()).toBe(true);
        expect(result.error.is("Core/Error/Unknown")).toBe(true);
        expect(result.error.message).toBe("Network error: Failed to fetch");
    });
});
