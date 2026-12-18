import React from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { SelectOption } from "./SelectOption.js";
import { SelectOptionMapper } from "./SelectOptionMapper.js";

describe("SelectOptionMapper", () => {
    it("should keep the icon", () => {
        const icon = React.createElement("span");
        const formatted = SelectOptionMapper.toFormatted(
            SelectOption.create({ value: "a", label: "A", icon })
        );
        expect(formatted.icon).toBe(icon);
    });

    it("should leave an option without an icon exactly as before", () => {
        const formatted = SelectOptionMapper.toFormatted(
            SelectOption.create({ value: "a", label: "A" })
        );
        expect(formatted).toStrictEqual({
            label: "A",
            value: "a",
            disabled: false,
            separator: false,
            options: []
        });
    });

    it("should keep separator, disabled and nested options", () => {
        const icon = React.createElement("span");
        const formatted = SelectOptionMapper.toFormatted(
            SelectOption.create({
                label: "Group",
                separator: true,
                options: [{ value: "x", label: "X", disabled: true, icon }]
            })
        );
        expect(formatted).toStrictEqual({
            label: "Group",
            value: null,
            disabled: false,
            separator: true,
            options: [
                { label: "X", value: "x", disabled: true, separator: false, options: [], icon }
            ]
        });
    });

    it("should create from a string without an icon", () => {
        const formatted = SelectOptionMapper.toFormatted(SelectOption.createFromString("a"));
        expect(formatted).toStrictEqual({
            label: "a",
            value: "a",
            disabled: false,
            separator: false,
            options: []
        });
    });
});
