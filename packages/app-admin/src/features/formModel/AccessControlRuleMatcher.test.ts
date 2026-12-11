import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { FormModelFeature } from "./feature.js";
import { AccessControlRuleMatcher } from "./abstractions.js";
import { FormModelFactory } from "./abstractions.js";
import type { IRule } from "./abstractions.js";
import { IdentityContext } from "~/features/security/IdentityContext/abstractions.js";
import { Identity } from "~/domain/Identity.js";

const createIdentity = (id: string, teamSlugs: string[] = []) => {
    const teams = teamSlugs.map(slug => ({ id: `${slug}-id`, slug, name: slug }));

    return Identity.createAuthenticated({
        id,
        type: "admin",
        displayName: id,
        roles: [],
        teams,
        permissions: [],
        profile: { external: false },
        currentTenant: { id: "root", name: "Root" },
        defaultTenant: { id: "root", name: "Root" }
    } as Identity.Data);
};

const accessRule = (value: IRule["value"]): IRule => ({
    type: "accessControl",
    target: "identity",
    operator: "matches",
    value,
    action: "hide"
});

const createContainer = (getIdentity: () => Identity) => {
    const container = new Container();
    FormModelFeature.register(container);
    container.registerInstance(IdentityContext, {
        getIdentity,
        setIdentity: () => {},
        clear: () => {}
    });
    return container;
};

const createMatcher = (identity: Identity) => {
    const container = createContainer(() => identity);
    return container.resolve(AccessControlRuleMatcher);
};

describe("AccessControlRuleMatcher", () => {
    it("matches the admin the rule names", () => {
        const matcher = createMatcher(createIdentity("user-1"));
        const rule = accessRule("admin:user-1");

        expect(matcher.matches(rule)).toBe(true);
    });

    it("doesn't match another admin", () => {
        const matcher = createMatcher(createIdentity("user-2"));
        const rule = accessRule("admin:user-1");

        expect(matcher.matches(rule)).toBe(false);
    });

    it("matches a member of the team the rule names, by team slug", () => {
        const matcher = createMatcher(createIdentity("user-2", ["editors"]));
        const rule = accessRule("team:editors");

        expect(matcher.matches(rule)).toBe(true);
    });

    it("doesn't match an admin outside the team", () => {
        const matcher = createMatcher(createIdentity("user-2", ["writers"]));
        const rule = accessRule("team:editors");

        expect(matcher.matches(rule)).toBe(false);
    });

    it("doesn't match a team by its id", () => {
        const matcher = createMatcher(createIdentity("user-2", ["editors"]));
        const rule = accessRule("team:editors-id");

        expect(matcher.matches(rule)).toBe(false);
    });

    it("doesn't match an anonymous identity", () => {
        const identity = Identity.createAnonymous();
        const matcher = createMatcher(identity);
        const rule = accessRule("admin:anonymous");

        expect(matcher.matches(rule)).toBe(false);
    });

    it.each([
        ["no scope", "user-1"],
        ["unknown scope", "role:user-1"],
        ["empty id", "admin:"],
        ["null", null],
        ["non-string", 1]
    ])("doesn't match a malformed value (%s)", (_, value) => {
        const matcher = createMatcher(createIdentity("user-1"));
        const rule = accessRule(value);

        expect(matcher.matches(rule)).toBe(false);
    });

    it("reads the identity at the time it is asked", () => {
        let identity = createIdentity("user-2");
        const container = createContainer(() => identity);
        const matcher = container.resolve(AccessControlRuleMatcher);
        const rule = accessRule("admin:user-1");

        expect(matcher.matches(rule)).toBe(false);

        identity = createIdentity("user-1");

        expect(matcher.matches(rule)).toBe(true);
    });

    it("is what the form's access-control rules go through", () => {
        // The identity matches nothing, so only the matcher registered below can hide the field.
        const identity = createIdentity("user-2");
        const container = createContainer(() => identity);
        container.registerInstance(AccessControlRuleMatcher, {
            matches: rule => rule.value === "team:anyone"
        });
        const factory = container.resolve(FormModelFactory);
        const form = factory.create({
            fields: fields => ({
                secret: fields
                    .text()
                    .label("Secret")
                    .rules([accessRule("team:anyone")]),
                open: fields
                    .text()
                    .label("Open")
                    .rules([accessRule("team:nobody")])
            })
        });

        expect(form.field("secret").visible).toBe(false);
        expect(form.field("open").visible).toBe(true);
    });
});
