import { describe, expect, it } from "vitest";
import { PreviewDomain } from "./PreviewDomain.js";
import { PreviewDomains } from "./PreviewDomains.js";

const OWN = PreviewDomain.parse("https://my-site.com");
const SAMPLE = PreviewDomain.parse("https://wb-demo.webiny.com");

describe("PreviewDomain", () => {
    it("drops trailing slashes, so a domain typed with one is the same domain", () => {
        expect(PreviewDomain.parse("https://my-site.com//").equals(OWN)).toBe(true);
        expect(PreviewDomain.parse(" https://my-site.com/ ").toString()).toBe(
            "https://my-site.com"
        );
    });

    it("defaults to the local frontend", () => {
        expect(PreviewDomain.default().toString()).toBe("http://localhost:3000");
    });
});

describe("PreviewDomains", () => {
    it("loads from the override over the setting", () => {
        const domains = PreviewDomains.from({ setting: OWN, override: SAMPLE });
        expect(domains.current()?.equals(SAMPLE)).toBe(true);
        expect(domains.isOverridden()).toBe(true);
    });

    it("loads from the setting when there is no override", () => {
        const domains = PreviewDomains.from({ setting: OWN, override: null });
        expect(domains.current()?.equals(OWN)).toBe(true);
        expect(domains.isOverridden()).toBe(false);
    });

    it("is not overridden when the override is the setting itself", () => {
        const domains = PreviewDomains.from({
            setting: OWN,
            override: PreviewDomain.parse("https://my-site.com/")
        });
        expect(domains.isOverridden()).toBe(false);
    });

    it("has no domain while the setting loads and there is no override", () => {
        const domains = PreviewDomains.from({ setting: null, override: null });
        expect(domains.current()).toBeNull();
        expect(domains.isOverridden()).toBe(false);
    });

    it("takes an override that differs from the setting", () => {
        const domains = PreviewDomains.from({ setting: OWN, override: null }).withOverride(SAMPLE);
        expect(domains.override?.equals(SAMPLE)).toBe(true);
        expect(domains.setting?.equals(OWN)).toBe(true);
    });

    it("drops an override equal to the setting", () => {
        const domains = PreviewDomains.from({ setting: OWN, override: SAMPLE }).withOverride(
            PreviewDomain.parse("https://my-site.com/")
        );
        expect(domains.override).toBeNull();
    });

    it("keeps an override while the setting loads", () => {
        const domains = PreviewDomains.from({ setting: null, override: null }).withOverride(OWN);
        expect(domains.override?.equals(OWN)).toBe(true);
    });

    it("compares absent domains as the same", () => {
        expect(PreviewDomain.same(null, null)).toBe(true);
        expect(PreviewDomain.same(OWN, null)).toBe(false);
        expect(PreviewDomain.same(OWN, PreviewDomain.parse("https://my-site.com/"))).toBe(true);
    });

    it("equals another with the same setting and override", () => {
        const domains = PreviewDomains.from({ setting: OWN, override: null });
        expect(
            domains.equals(
                PreviewDomains.from({
                    setting: PreviewDomain.parse("https://my-site.com/"),
                    override: null
                })
            )
        ).toBe(true);
        expect(domains.equals(PreviewDomains.from({ setting: OWN, override: SAMPLE }))).toBe(false);
        expect(domains.equals(PreviewDomains.from({ setting: null, override: null }))).toBe(false);
    });
});
