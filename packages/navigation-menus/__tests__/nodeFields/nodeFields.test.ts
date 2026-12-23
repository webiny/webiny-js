import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { useHandler } from "~tests/helpers/useHandler.js";
import { NodeFieldRegistry } from "~/api/features/NodeFields/abstractions/index.js";
import { NodeFieldBuilder } from "~/api/features/NodeFields/NodeFieldBuilder.js";
import { NavigationMenuNodeExtension } from "~/exports/api/navigation-menus.js";
import type { Container } from "@webiny/di";

class TestFieldsImpl implements NavigationMenuNodeExtension.Interface {
    public execute(fields: NavigationMenuNodeExtension.Fields) {
        fields.add("description", f =>
            f
                .type("longText")
                .label("Description")
                .validation(v => v.maxLength(80))
        );
        fields.add("icon", f =>
            f
                .type("text")
                .label("Icon")
                .translatable(false)
                .validation(v => v.required().pattern(/^[a-z-]+$/))
        );
        fields.add("section", f =>
            f
                .type("select")
                .label("Layout section")
                .options([{ label: "Featured", value: "featured" }])
        );
        fields.add("weight", f =>
            f
                .type("number")
                .label("Weight")
                .validation(v => v.min(0).max(10))
        );
    }
}

const TestFields = NavigationMenuNodeExtension.createImplementation({
    implementation: TestFieldsImpl,
    dependencies: []
});

class DuplicateFieldsImpl implements NavigationMenuNodeExtension.Interface {
    public execute(fields: NavigationMenuNodeExtension.Fields) {
        fields.add("icon", f => f.type("text").label("Icon again"));
    }
}

const DuplicateFields = NavigationMenuNodeExtension.createImplementation({
    implementation: DuplicateFieldsImpl,
    dependencies: []
});

const resolveRegistry = async (...impls: Array<(c: Container) => void>) => {
    const { container } = await useHandler({
        register: container => impls.forEach(register => register(container))
    }).handle();
    return container.resolve(NodeFieldRegistry);
};

const registerTest = (c: Container) => c.register(TestFields);

describe("NodeFieldRegistry", () => {
    it("lists definitions with translatable defaults", async () => {
        const registry = await resolveRegistry(registerTest);
        const list = registry.list();
        expect(list).toHaveLength(4);
        const byId = (id: string) => list.find(d => d.fieldId === id)!;
        expect(byId("description").translatable).toBe(true);
        expect(byId("icon").translatable).toBe(false);
        expect(byId("section").translatable).toBe(false);
        expect(registry.layout()).toEqual([["description"], ["icon"], ["section"], ["weight"]]);
    });

    it("validates values", async () => {
        const registry = await resolveRegistry(registerTest);
        expect(registry.validate({ icon: "home" })).toEqual([]);
        const missing = registry.validate({});
        expect(missing).toHaveLength(1);
        expect(missing[0].fieldId).toBe("icon");
        expect(registry.validate({ icon: "Home!" })[0].fieldId).toBe("icon");
        expect(registry.validate({ icon: "home", description: "x".repeat(81) })[0].fieldId).toBe(
            "description"
        );
        expect(registry.validate({ icon: "home", section: "other" })[0].fieldId).toBe("section");
        expect(registry.validate({ icon: "home", weight: 11 })[0].fieldId).toBe("weight");
        expect(registry.validate({ icon: "home", unknownKey: { a: 1 } })).toEqual([]);
    });

    it("keeps the flags of a pattern regex", () => {
        const builder = new NodeFieldBuilder();
        builder.add("code", f => f.type("text").validation(v => v.pattern(/^[a-z]+$/i)));
        const definition = builder.getDefinitions().find(d => d.fieldId === "code")!;
        expect(definition.patternFlags).toBe("i");
    });

    it("validates with the flags of a pattern regex and only real dates", async () => {
        class FlagFieldsImpl implements NavigationMenuNodeExtension.Interface {
            public execute(fields: NavigationMenuNodeExtension.Fields) {
                fields.add("code", f => f.type("text").validation(v => v.pattern(/^[a-z]+$/i)));
                fields.add("day", f => f.type("date"));
            }
        }
        const FlagFields = NavigationMenuNodeExtension.createImplementation({
            implementation: FlagFieldsImpl,
            dependencies: []
        });
        const registry = await resolveRegistry(c => c.register(FlagFields));
        expect(registry.validate({ code: "ABC" })).toEqual([]);
        expect(registry.validate({ code: "ab1" })[0].fieldId).toBe("code");
        expect(registry.validate({ day: "2026-02-31" })[0].fieldId).toBe("day");
    });

    it("throws on a duplicate fieldId across extensions", async () => {
        await expect(
            resolveRegistry(registerTest, c => c.register(DuplicateFields))
        ).rejects.toThrow(/icon/);
    });

    it("throws when a validator does not belong to the field type", () => {
        const builder = new NodeFieldBuilder();
        expect(() =>
            builder.add("bad", f => f.type("number").validation(v => v.minLength(1)))
        ).toThrow();
    });

    it("throws on invalid fieldId, missing type and select without options", () => {
        const builder = new NodeFieldBuilder();
        expect(() => builder.add("Bad-id", f => f.type("text"))).toThrow(/fieldId/);
        expect(() => builder.add("noType", f => f as never)).toThrow(/type/);
        expect(() => builder.add("sel", f => f.type("select"))).toThrow(/options/);
    });

    it("uses the last layout call and rejects unknown ids", async () => {
        const builder = new NodeFieldBuilder();
        builder.add("a", f => f.type("text"));
        builder.add("b", f => f.type("text"));
        builder.layout([["a"]]);
        builder.layout([["b", "a"]]);
        expect(builder.getLayout()).toEqual([["b", "a"]]);
        builder.layout([["zzz"]]);
        expect(() => builder.getLayout()).toThrow(/zzz/);
    });
});
