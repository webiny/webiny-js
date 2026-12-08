import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { Encryption } from "@webiny/api-core/features/encryption/index.js";
import { GetDecryptedSettingsUseCase } from "~/api/features/GetDecryptedSettings/index.js";
import { AiCapability } from "~/api/features/Capabilities/abstractions.js";
import { ResolveAiCapabilityUseCase } from "~/api/features/Capabilities/abstractions.js";
import { ConfiguredAiModelsService } from "~/api/features/ConfiguredAiModels/index.js";
import { ResolveAiCapabilityUseCaseImplementation } from "~/api/features/Capabilities/ResolveAiCapabilityUseCase.js";
import { AiCapabilityDisabledError } from "~/api/features/Capabilities/AiCapabilityDisabledError.js";
import type { IAiPowerUpsSettings } from "~/api/types.js";

type Items = IAiPowerUpsSettings["capabilities"]["items"];
type Roles = IAiPowerUpsSettings["modelRoles"]["roles"];

const CHEAP = "anthropic/claude-haiku-4-5";
const MAIN = "anthropic/claude-sonnet-4-5";

const roles = (partial: Partial<Roles> = {}): Roles => ({
    fast: { connectionId: "", model: "" },
    standard: { connectionId: "conn-1", model: MAIN },
    vision: { connectionId: "", model: "" },
    ...partial
});

function settings(params: {
    roles?: Partial<Roles>;
    items?: Items;
    connections?: IAiPowerUpsSettings["connections"]["presets"];
}): IAiPowerUpsSettings {
    return {
        connections: {
            presets: params.connections ?? [
                {
                    id: "conn-1",
                    name: "Anthropic (prod)",
                    sdkName: "anthropic",
                    apiKeyMasked: "sk-ant-1…9999",
                    apiKeyEncrypted: "encrypted-1"
                }
            ]
        },
        modelRoles: { roles: roles(params.roles) },
        capabilities: { items: params.items ?? {} }
    } as unknown as IAiPowerUpsSettings;
}

/** `standard` and `fast` differ, so which role answered is visible in the model alone. */
class TestCapability implements AiCapability.Interface {
    readonly id = "testCapability";
    readonly label = "Test capability";
    readonly description = "For tests.";
    readonly defaultRole = "standard" as const;
    readonly guidance = "Webiny guidance.";
}

class RolelessCapability implements AiCapability.Interface {
    readonly id = "testNoGuidance";
    readonly label = "No guidance";
    readonly description = "Prompt is assembled per request.";
    readonly defaultRole = "vision" as const;
}

/** The `model` argument is not used by these tests; the resolver only needs the service to exist. */
class StubConfiguredAiModels implements ConfiguredAiModelsService.Interface {
    async list() {
        return Result.ok([]);
    }
    async findConnection() {
        return Result.ok(null);
    }
}

class StubEncryption implements Encryption.Interface {
    async encrypt(plain: string) {
        return `encrypted-${plain}`;
    }
    /** Prefixed so a test can tell a decrypted key from the stored ciphertext. */
    async decrypt(encrypted: string) {
        return `decrypted:${encrypted}`;
    }
}

function resolver(value: IAiPowerUpsSettings) {
    const container = new Container();

    container.register(
        AiCapability.createImplementation({ implementation: TestCapability, dependencies: [] })
    );
    container.register(
        AiCapability.createImplementation({ implementation: RolelessCapability, dependencies: [] })
    );
    // Closes over `value`, so it has to be built per call rather than hoisted like the others.
    class StubGetDecryptedSettings implements GetDecryptedSettingsUseCase.Interface {
        constructor(private encryption: Encryption.Interface) {}

        async execute() {
            const presets = await Promise.all(
                value.connections.presets.map(async preset => ({
                    ...preset,
                    apiKey: preset.apiKeyEncrypted
                        ? await this.encryption.decrypt(preset.apiKeyEncrypted)
                        : undefined
                }))
            );
            return Result.ok({ ...value, connections: { ...value.connections, presets } });
        }
    }

    container.register(
        GetDecryptedSettingsUseCase.createImplementation({
            implementation: StubGetDecryptedSettings,
            dependencies: [Encryption]
        })
    );
    container.register(
        Encryption.createImplementation({
            implementation: StubEncryption,
            dependencies: []
        })
    );
    container.register(
        ConfiguredAiModelsService.createImplementation({
            implementation: StubConfiguredAiModels,
            dependencies: []
        })
    );
    container.register(ResolveAiCapabilityUseCaseImplementation);

    return container.resolve(ResolveAiCapabilityUseCase);
}

describe("ResolveAiCapabilityUseCase", () => {
    it("uses the capability's default role", async () => {
        const result = await resolver(settings({})).execute("testCapability");

        expect(result.isOk()).toBe(true);
        expect(result.value.model).toBe(MAIN);
        expect(result.value.roleId).toBe("standard");
        expect(result.value.connection).toEqual({
            sdkName: "anthropic",
            apiKey: "decrypted:encrypted-1"
        });
    });

    it("decrypts the key rather than handing back what is stored", async () => {
        const result = await resolver(settings({})).execute("testCapability");

        expect(result.value.connection.apiKey).not.toBe("encrypted-1");
    });

    it("honours a role chosen for the capability", async () => {
        const result = await resolver(
            settings({
                roles: { fast: { connectionId: "conn-1", model: CHEAP } },
                items: { testCapability: { overrides: { roleId: "fast" } } }
            })
        ).execute("testCapability");

        expect(result.value.model).toBe(CHEAP);
        expect(result.value.roleId).toBe("fast");
    });

    it("lets a pinned connection and model beat the role", async () => {
        const result = await resolver(
            settings({
                items: {
                    testCapability: {
                        overrides: { roleId: "fast", connectionId: "conn-1", model: CHEAP }
                    }
                }
            })
        ).execute("testCapability");

        expect(result.value.model).toBe(CHEAP);
        expect(result.value.roleId).toBeNull();
    });

    it("ignores a half-finished pin, because guessing the other half is worse", async () => {
        const result = await resolver(
            settings({ items: { testCapability: { overrides: { model: CHEAP } } } })
        ).execute("testCapability");

        expect(result.value.model).toBe(MAIN);
        expect(result.value.roleId).toBe("standard");
    });

    it("falls back to standard when an empty role is not vision, and says so", async () => {
        const result = await resolver(
            settings({ items: { testCapability: { overrides: { roleId: "fast" } } } })
        ).execute("testCapability");

        expect(result.value.model).toBe(MAIN);
        expect(result.value.roleId).toBe("standard");
        expect(result.value.fellBackToStandard).toBe(true);
    });

    /*
     * Vision work sends images, and nothing guarantees Standard accepts them. A clear "set a
     * Vision model" beats a provider error about image input, even though Standard is right there.
     */
    it("refuses an empty vision role rather than falling back to standard", async () => {
        const result = await resolver(settings({})).execute("testNoGuidance");

        expect(result.isFail()).toBe(true);
        expect(result.error.message).toContain('"vision" role');
        expect(result.error.message).toContain("does not fall back");
    });

    it("runs vision work on the vision role when it is set", async () => {
        const result = await resolver(
            settings({ roles: { vision: { connectionId: "conn-1", model: CHEAP } } })
        ).execute("testNoGuidance");

        expect(result.value.model).toBe(CHEAP);
        expect(result.value.roleId).toBe("vision");
        expect(result.value.fellBackToStandard).toBe(false);
    });

    it("fails with a message naming the settings screen when nothing is configured", async () => {
        const result = await resolver(
            settings({ roles: { standard: { connectionId: "", model: "" } } })
        ).execute("testCapability");

        expect(result.isFail()).toBe(true);
        expect(result.error.message).toContain("Model roles");
    });

    it("fails when the role names a connection that has been deleted", async () => {
        const result = await resolver(settings({ connections: [] })).execute("testCapability");

        expect(result.isFail()).toBe(true);
        expect(result.error.message).toContain("no longer exists");
    });

    it("fails when the connection exists but has no key", async () => {
        const result = await resolver(
            settings({
                connections: [
                    {
                        id: "conn-1",
                        name: "Anthropic (prod)",
                        sdkName: "anthropic",
                        apiKeyMasked: "",
                        apiKeyEncrypted: ""
                    }
                ]
            })
        ).execute("testCapability");

        expect(result.isFail()).toBe(true);
        expect(result.error.message).toContain("no API key");
    });

    it("rejects a model paired with another vendor's credential", async () => {
        const result = await resolver(
            settings({ roles: { standard: { connectionId: "conn-1", model: "openai/gpt-5" } } })
        ).execute("testCapability");

        expect(result.isFail()).toBe(true);
        expect(result.error.message).toContain("cannot run on");
    });

    it("returns the capability's own guidance by default", async () => {
        const result = await resolver(settings({})).execute("testCapability");

        expect(result.value.guidance).toBe("Webiny guidance.");
        expect(result.value.additionalInstructions).toBe("");
    });

    it("ignores a prompt override, because there is no such thing any more", async () => {
        const result = await resolver(
            settings({
                items: {
                    testCapability: { overrides: { guidance: "Mine now." } } as Items[string]
                }
            })
        ).execute("testCapability");

        expect(result.value.guidance).toBe("Webiny guidance.");
    });

    it("passes additional instructions through, trimmed", async () => {
        const result = await resolver(
            settings({
                items: {
                    testCapability: { overrides: { additionalInstructions: "  Be brief.  " } }
                }
            })
        ).execute("testCapability");

        expect(result.value.additionalInstructions).toBe("Be brief.");
    });

    /*
     * Enforced here rather than only in the admin, so the GraphQL mutation behind a hidden button
     * is off too. The screen hiding the affordance is a courtesy; this is the gate.
     */
    it("refuses a capability that was switched off", async () => {
        const result = await resolver(
            settings({ items: { testCapability: { enabled: false, overrides: {} } } })
        ).execute("testCapability");

        expect(result.isFail()).toBe(true);
        expect(result.error.message).toContain("switched off");
    });

    /*
     * Typed, so a caller that runs on its own (an upload, a page save) can skip instead of
     * reporting a deliberate setting as a failure every time it fires.
     */
    it("reports switched off as its own error type", async () => {
        const result = await resolver(
            settings({ items: { testCapability: { enabled: false, overrides: {} } } })
        ).execute("testCapability");

        expect(result.error).toBeInstanceOf(AiCapabilityDisabledError);

        const error = result.error as AiCapabilityDisabledError;
        expect(error.code).toBe("AiPowerUps/Capability/Disabled");
        expect(error.capabilityId).toBe("testCapability");
    });

    /* Absent means enabled: a licence turns a capability on without anyone opting in. */
    it("runs a capability nobody has an entry for", async () => {
        const result = await resolver(settings({})).execute("testCapability");

        expect(result.isOk()).toBe(true);
    });

    it("runs a capability whose entry only carries overrides", async () => {
        const result = await resolver(
            settings({
                items: { testCapability: { overrides: { additionalInstructions: "Hi." } } }
            })
        ).execute("testCapability");

        expect(result.isOk()).toBe(true);
    });

    it("fails loudly on an unregistered capability id", async () => {
        const result = await resolver(settings({})).execute("nope.notRegistered");

        expect(result.isFail()).toBe(true);
        expect(result.error.message).toContain("Unknown AI capability");
    });
});

/*
 * The other half of typing "switched off": only that one is a decision, so only it may take the
 * quiet path. Every misconfiguration has to stay a plain error, or background work would stop
 * reporting it. The Vision rule added one more such failure, which is why it is listed.
 */
describe("ResolveAiCapabilityUseCase misconfigurations", () => {
    const misconfigured: Array<[string, IAiPowerUpsSettings, string]> = [
        ["no vision model", settings({}), "testNoGuidance"],
        [
            "no model at all",
            settings({ roles: { standard: { connectionId: "", model: "" } } }),
            "testCapability"
        ],
        ["deleted connection", settings({ connections: [] }), "testCapability"]
    ];

    it.each(misconfigured)(
        "keeps %s out of the quiet, switched-off path",
        async (_label, value, id) => {
            const result = await resolver(value).execute(id);

            expect(result.isFail()).toBe(true);
            expect(result.error).not.toBeInstanceOf(AiCapabilityDisabledError);
        }
    );
});
