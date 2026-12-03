import { describe, it, expect } from "vitest";
import { FeatureFlags as FeatureFlagsClass } from "@webiny/feature-flags";
import type { WCP_FEATURE_LABEL } from "@webiny/wcp";
import type { ILicense } from "@webiny/wcp/types.js";
import { Container } from "@webiny/di";
import { FeatureFlags } from "~/features/featureFlags/abstractions.js";
import { FeatureFlagsWithLicenseDecorator } from "~/features/featureFlags/decorators/FeatureFlagsWithLicenseDecorator.js";
import { WcpLicenseProvider } from "~/features/wcp/WcpLicenseProvider.js";

/*
 * Every `canUse*` accessor on the license, so the fake answers all of them rather than only the ones
 * a test happens to flip. `AssertNever` below fails the build when `ILicense` grows one that is
 * missing here, which is what keeps the two in step.
 */
type LicenseCapability = Exclude<
    keyof ILicense,
    "getRawLicense" | "getProject" | "toDto" | "canUseFeature"
>;

const LICENSE_CAPABILITIES = [
    "canUseAacl",
    "canUseTeams",
    "canUseAuditLogs",
    "canUsePrivateFiles",
    "canUseFileManagerThreatDetection",
    "canUseFolderLevelPermissions",
    "canUseRecordLocking",
    "canUseWorkflows",
    "canUseHcmsFieldPermissions",
    "canUseAiImageEnrichment",
    "canUseAiPageGeneration",
    "canUseAiPageTranslation",
    "canUseAiLexicalGeneration",
    "canUseAiAdminAssistant",
    "canUseAiMcp",
    "canUseAiEntryGeneration",
    "canUseAiEntryComparison",
    "canUseAiEntryTranslation",
    "canUseAbTesting",
    "canUseAiPowerups",
    "canUseCollaboration",
    "canUseComments",
    "canUseActivityLog",
    "canUseLanguages"
] as const satisfies readonly LicenseCapability[];

type AssertNever<T extends never> = T;
type _EveryCapabilityIsCovered = AssertNever<
    Exclude<LicenseCapability, (typeof LICENSE_CAPABILITIES)[number]>
>;

interface LicenseOptions {
    present: boolean;
    // What the license sells. Anything not listed is withheld.
    allows?: LicenseCapability[];
    // `canUseFeature` is the older, string-keyed way of asking the same question.
    allowsFeatures?: (keyof typeof WCP_FEATURE_LABEL)[];
}

const license = ({ present, allows = [], allowsFeatures = [] }: LicenseOptions): ILicense => {
    const granted = new Set<LicenseCapability>(allows);

    return {
        ...Object.fromEntries(LICENSE_CAPABILITIES.map(name => [name, () => granted.has(name)])),
        getRawLicense: () => (present ? {} : null),
        canUseFeature: (featureId: keyof typeof WCP_FEATURE_LABEL) =>
            allowsFeatures.includes(featureId)
    } as unknown as ILicense;
};

const flagsFor = (config: Record<string, unknown>, options: LicenseOptions) => {
    const container = new Container();

    container.registerInstance(FeatureFlags, {
        get: () => new FeatureFlagsClass(config as never)
    });
    container.registerInstance(WcpLicenseProvider, {
        get: () => license(options)
    } as never);
    container.registerDecorator(FeatureFlagsWithLicenseDecorator);

    return container.resolve(FeatureFlags).get();
};

describe("FeatureFlagsWithLicenseDecorator", () => {
    describe("license-governed flags", () => {
        it("stays off when the license blocks it, even if config enables it", () => {
            const flags = flagsFor({ advancedAccessControlLayer: true }, { present: true });

            expect(flags.isEnabled("advancedAccessControlLayer")).toBe(false);
        });

        it("is on when the license allows it and config is unset", () => {
            const flags = flagsFor({}, { present: true, allows: ["canUseAacl"] });

            expect(flags.isEnabled("advancedAccessControlLayer")).toBe(true);
        });

        it("lets config disable what the license allows", () => {
            const flags = flagsFor(
                { advancedAccessControlLayer: false },
                { present: true, allows: ["canUseAacl"] }
            );

            expect(flags.isEnabled("advancedAccessControlLayer")).toBe(false);
        });

        // The one flag still asked for by name rather than through a dedicated accessor.
        it("governs multiTenancy through canUseFeature", () => {
            const licensed = flagsFor({}, { present: true, allowsFeatures: ["multiTenancy"] });
            const unlicensed = flagsFor({ multiTenancy: true }, { present: true });

            expect(licensed.isEnabled("multiTenancy")).toBe(true);
            expect(unlicensed.isEnabled("multiTenancy")).toBe(false);
        });

        it("governs languages through canUseLanguages, not the multiTenancy flag", () => {
            const licensed = flagsFor({}, { present: true, allows: ["canUseLanguages"] });
            const unlicensed = flagsFor(
                { languages: true },
                { present: true, allowsFeatures: ["multiTenancy"] }
            );

            expect(licensed.isEnabled("languages")).toBe(true);
            expect(unlicensed.isEnabled("languages")).toBe(false);
        });

        it("lets config disable languages the license allows", () => {
            const flags = flagsFor(
                { languages: false },
                { present: true, allows: ["canUseLanguages"] }
            );

            expect(flags.isEnabled("languages")).toBe(false);
        });

        it("carries languages through the DTO the admin app reads", () => {
            const flags = flagsFor({}, { present: true, allows: ["canUseLanguages"] });

            expect(flags.toDto()).toMatchObject({ languages: true });
        });
    });

    describe("capabilities the license sells", () => {
        /*
         * Every one of these used to be config-governed, because the accessor existed on the license
         * but nothing wired it into LICENSE_CHECKS. Config alone could turn on something the customer
         * had not bought.
         */
        it("keeps an AI capability off when the license withholds it, whatever config says", () => {
            const flags = flagsFor(
                { aiPowerups: { cms: { entryGeneration: true } } },
                { present: true }
            );

            expect(flags.isEnabled("aiPowerups.cms.entryGeneration")).toBe(false);
        });

        it("grants an AI capability the license allows, with no config", () => {
            const flags = flagsFor({}, { present: true, allows: ["canUseAiEntryGeneration"] });

            expect(flags.isEnabled("aiPowerups.cms.entryGeneration")).toBe(true);
        });

        it("lets config disable an AI capability the license allows", () => {
            const flags = flagsFor(
                { aiPowerups: { cms: { entryGeneration: false } } },
                { present: true, allows: ["canUseAiEntryGeneration"] }
            );

            expect(flags.isEnabled("aiPowerups.cms.entryGeneration")).toBe(false);
        });

        /*
         * The `aiPowerups` parent is a license check of its own, so it is asked separately here.
         * Whether the license derives that answer from its children is `License.canUseAiPowerups`'s
         * business, not this decorator's.
         */
        it("asks the license about the aiPowerups parent", () => {
            const flags = flagsFor({}, { present: true, allows: ["canUseAiPowerups"] });

            expect(flags.isEnabled("aiPowerups")).toBe(true);
        });

        it("leaves the aiPowerups parent off when the license withholds it", () => {
            const flags = flagsFor({}, { present: true });

            expect(flags.isEnabled("aiPowerups")).toBe(false);
        });

        /*
         * The assistant shipped ungated: it had no accessor, no LICENSE_CHECKS entry, and no flag
         * check anywhere in the chat feature, so every project got it regardless of license.
         */
        it("governs the admin assistant, which shipped ungated", () => {
            const licensed = flagsFor({}, { present: true, allows: ["canUseAiAdminAssistant"] });
            const unlicensed = flagsFor(
                { aiPowerups: { adminAssistant: true } },
                { present: true }
            );

            expect(licensed.isEnabled("aiPowerups.adminAssistant")).toBe(true);
            expect(unlicensed.isEnabled("aiPowerups.adminAssistant")).toBe(false);
        });

        /*
         * `isEnabled` answering correctly is not enough: the admin app never calls it, it reads the
         * DTO this serialises to. The assistant shipped with the flag wired into LICENSE_CHECKS but
         * missing from `toDto`, so the api said yes, the browser never heard, and the palette hid a
         * feature the project had paid for.
         */
        it("carries the admin assistant through the DTO the admin app reads", () => {
            // The parent too: `toDto` omits the whole `aiPowerups` object when it is off. The real
            // `License` derives the parent from its children, this fake answers each one on its own.
            const flags = flagsFor(
                {},
                { present: true, allows: ["canUseAiAdminAssistant", "canUseAiPowerups"] }
            );

            const dto = flags.toDto();

            expect(dto.aiPowerups).toMatchObject({ adminAssistant: true });
        });

        it("lets config disable the admin assistant the license allows", () => {
            const flags = flagsFor(
                { aiPowerups: { adminAssistant: false } },
                { present: true, allows: ["canUseAiAdminAssistant"] }
            );

            expect(flags.isEnabled("aiPowerups.adminAssistant")).toBe(false);
        });

        it("governs collaboration", () => {
            const licensed = flagsFor(
                {},
                { present: true, allows: ["canUseCollaboration", "canUseComments"] }
            );
            const unlicensed = flagsFor({ collaboration: { comments: true } }, { present: true });

            expect(licensed.isEnabled("collaboration.comments")).toBe(true);
            expect(licensed.isEnabled("collaboration.activityLog")).toBe(false);
            expect(unlicensed.isEnabled("collaboration.comments")).toBe(false);
        });
    });

    describe("a project's own flags", () => {
        /*
         * The reason this decorator changed: an unlicensed install could not enable a flag it had
         * declared itself, which the license has no business preventing.
         */
        it("can be enabled by config with no license at all", () => {
            const flags = flagsFor({ myCustomFlag: true }, { present: false });

            expect(flags.isEnabled("myCustomFlag")).toBe(true);
        });

        it("stays off without a license when config does not enable it", () => {
            const flags = flagsFor({ myCustomFlag: true }, { present: false });

            expect(flags.isEnabled("somethingElse")).toBe(false);
        });

        it("supports nested custom flags without a license", () => {
            const flags = flagsFor({ myApp: { newThing: true } }, { present: false });

            expect(flags.isEnabled("myApp.newThing")).toBe(true);
            expect(flags.isEnabled("myApp.otherThing")).toBe(false);
        });

        it("is enabled by config with a license present too", () => {
            const flags = flagsFor({ myCustomFlag: true }, { present: true });

            expect(flags.isEnabled("myCustomFlag")).toBe(true);
        });

        /*
         * The bug this closes. A license used to make EVERY unrecognised name true, because the
         * branch was "on unless explicitly disabled". An undeclared flag was on, and so was a typo,
         * which is the part that made it dangerous: `isEnabled("aiPowerupz")` guarded nothing and
         * read as if it did.
         */
        it("is off when nothing declared it, even with a license", () => {
            const flags = flagsFor({}, { present: true });

            expect(flags.isEnabled("experimentalSuperFeat")).toBe(false);
            expect(flags.isEnabled("aiPowerupz")).toBe(false);
        });

        it("is off when config disables it", () => {
            const flags = flagsFor({ myCustomFlag: false }, { present: true });

            expect(flags.isEnabled("myCustomFlag")).toBe(false);
        });
    });

    /*
     * The MCP endpoint. The license sells it: the config can switch it off, never on.
     */
    describe("aiPowerups.mcp", () => {
        it("is off when the license doesn't sell it, even with config on", () => {
            for (const present of [true, false]) {
                const flags = flagsFor({ aiPowerups: { mcp: true } }, { present });

                expect(flags.isEnabled("aiPowerups.mcp")).toBe(false);
            }
        });

        it("is on when the license sells it and config leaves it unset", () => {
            const flags = flagsFor({}, { present: true, allows: ["canUseAiMcp"] });

            expect(flags.isEnabled("aiPowerups.mcp")).toBe(true);
        });

        it("is on when the license sells it and config turns on all of aiPowerups", () => {
            const flags = flagsFor(
                { aiPowerups: true },
                { present: true, allows: ["canUseAiMcp"] }
            );

            expect(flags.isEnabled("aiPowerups.mcp")).toBe(true);
        });

        it("is off when the license sells it and config disables it", () => {
            const off = flagsFor(
                { aiPowerups: { mcp: false } },
                { present: true, allows: ["canUseAiMcp"] }
            );
            const allOff = flagsFor(
                { aiPowerups: false },
                { present: true, allows: ["canUseAiMcp"] }
            );

            expect(off.isEnabled("aiPowerups.mcp")).toBe(false);
            expect(allOff.isEnabled("aiPowerups.mcp")).toBe(false);
        });
    });

    /*
     * Webhooks are opt-out: on unless the project sets `webhooks: false`. The decorator rebuilds its
     * flags from `toDto()`, so an unset flag must come out of that round trip as on, not as `false`.
     */
    describe("webhooks", () => {
        it("stays on when config leaves it unset, with or without a license", () => {
            for (const present of [true, false]) {
                const flags = flagsFor({}, { present });

                expect(flags.isExplicitlyDisabled("webhooks")).toBe(false);
                expect(flags.toDto().webhooks).toBe(true);
            }
        });

        it("is off when config disables it", () => {
            const flags = flagsFor({ webhooks: false }, { present: true });

            expect(flags.isExplicitlyDisabled("webhooks")).toBe(true);
            expect(flags.toDto().webhooks).toBe(false);
        });
    });

    // OAuth (apps signing in to the project) is opt-out too: on unless the project sets `oauth: false`.
    describe("oauth", () => {
        it("stays on when config leaves it unset, with or without a license", () => {
            for (const present of [true, false]) {
                const flags = flagsFor({}, { present });

                expect(flags.isExplicitlyDisabled("oauth")).toBe(false);
                expect(flags.toDto().oauth).toBe(true);
            }
        });

        it("is off when config disables it", () => {
            const flags = flagsFor({ oauth: false }, { present: true });

            expect(flags.isExplicitlyDisabled("oauth")).toBe(true);
            expect(flags.toDto().oauth).toBe(false);
        });
    });

    /*
     * Navigation menus are opt-out like webhooks: on unless the project sets
     * `navigationMenus: false`, with or without a license.
     */
    describe("navigationMenus", () => {
        it("stays on when config leaves it unset, with or without a license", () => {
            for (const present of [true, false]) {
                const flags = flagsFor({}, { present });

                expect(flags.isExplicitlyDisabled("navigationMenus")).toBe(false);
                expect(flags.toDto().navigationMenus).toBe(true);
            }
        });

        it("is off when config disables it", () => {
            const flags = flagsFor({ navigationMenus: false }, { present: true });

            expect(flags.isExplicitlyDisabled("navigationMenus")).toBe(true);
            expect(flags.toDto().navigationMenus).toBe(false);
        });
    });

    /*
     * The Tenant Manager's storage picker is the project's own switch: off unless the config turns it
     * on, whatever the license.
     */
    describe("perTenantStorage", () => {
        it("is on only when the config turns it on, with or without a license", () => {
            for (const present of [true, false]) {
                expect(flagsFor({}, { present }).toDto().perTenantStorage).toBe(false);
                const flags = flagsFor({ perTenantStorage: true }, { present });
                expect(flags.isEnabled("perTenantStorage")).toBe(true);
                expect(flags.toDto().perTenantStorage).toBe(true);
            }
        });
    });
});
