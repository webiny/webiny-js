import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import { AiCapability } from "~/api/features/Capabilities/abstractions.js";
import { ListAiCapabilitiesUseCase } from "~/api/features/Capabilities/abstractions.js";
import { ListAiCapabilitiesUseCaseImplementation } from "~/api/features/Capabilities/ListAiCapabilitiesUseCase.js";

class WithGuidance implements AiCapability.Interface {
    readonly id = "cmsCompareEntryRevisions";
    readonly label = "CMS revision comparison";
    readonly description = "For tests.";
    readonly defaultRole = "fast" as const;
    readonly guidance = "Webiny's own prompt, which must not leave the api.";
}

class WithoutGuidance implements AiCapability.Interface {
    readonly id = "cmsGenerateEntry";
    readonly label = "CMS entry generation";
    readonly description = "For tests.";
    readonly defaultRole = "standard" as const;
}

function registerIdentity(container: Container, anonymous = false) {
    container.registerInstance(IdentityContext, {
        getIdentity: () => ({ isAnonymous: () => anonymous })
    } as unknown as IdentityContext.Interface);
}

function useCase(...capabilities: Array<new () => AiCapability.Interface>) {
    const container = new Container();
    registerIdentity(container);

    for (const implementation of capabilities) {
        container.register(AiCapability.createImplementation({ implementation, dependencies: [] }));
    }
    container.register(ListAiCapabilitiesUseCaseImplementation);

    return container.resolve(ListAiCapabilitiesUseCase);
}

describe("ListAiCapabilitiesUseCase", () => {
    it("returns every registered capability", async () => {
        const result = (await useCase(WithGuidance, WithoutGuidance).execute()).value;

        expect(result.map(c => c.id)).toEqual(
            expect.arrayContaining(["cmsCompareEntryRevisions", "cmsGenerateEntry"])
        );
    });

    it("returns the fields the settings screen renders a row from", async () => {
        const result = (await useCase(WithoutGuidance).execute()).value;

        expect(result[0]).toEqual({
            id: "cmsGenerateEntry",
            label: "CMS entry generation",
            description: "For tests.",
            defaultRole: "standard"
        });
    });

    /*
     * A capability's prompt is implementation, not settings. There is no reason to ship ours to
     * everyone who can read the settings screen, and the summary has no field for it.
     */
    it("never exposes a capability's guidance", async () => {
        const result = (await useCase(WithGuidance).execute()).value;

        expect(result[0]).not.toHaveProperty("guidance");
        expect(JSON.stringify(result)).not.toContain("must not leave the api");
    });

    it("returns an empty list when nothing is registered", async () => {
        const container = new Container();
        registerIdentity(container);
        container.register(ListAiCapabilitiesUseCaseImplementation);

        const result = await container.resolve(ListAiCapabilitiesUseCase).execute();
        expect(result.value).toEqual([]);
    });

    it("is refused for anonymous callers", async () => {
        const container = new Container();
        registerIdentity(container, true);
        container.register(
            AiCapability.createImplementation({ implementation: WithGuidance, dependencies: [] })
        );
        container.register(ListAiCapabilitiesUseCaseImplementation);

        const result = await container.resolve(ListAiCapabilitiesUseCase).execute();
        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(NotAuthorizedError);
    });
});
