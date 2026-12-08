import React from "react";
import { renderToString } from "react-dom/server";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { PreviewElementSlot } from "./PreviewElementSlot.js";

describe("PreviewElementSlot", () => {
    it("gives an empty slot's drop area the full width, also in a flex parent that doesn't stretch", () => {
        const html = renderToString(
            <PreviewElementSlot parentId={"box-1"} slot={"children"} elements={[]} />
        );
        // React drops a value with `!important` ("100% !important"): the drop area then had no
        // width, and in a parent with `align-items: center` it collapsed to 0px.
        expect(html).not.toContain("important");
        expect(html).toContain("width:100%");
        expect(html).toContain("align-self:stretch");
        expect(html).toContain('data-empty="true"');
    });
});
