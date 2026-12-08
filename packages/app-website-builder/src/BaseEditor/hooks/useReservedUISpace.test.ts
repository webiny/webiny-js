import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { measureReservedSpace } from "./useReservedUISpace.js";

const element = (parent: Element, affects: string, size: { width?: number; height?: number }) => {
    const el = document.createElement("div");
    el.setAttribute("data-affects-preview", affects);
    el.getBoundingClientRect = () =>
        ({ width: size.width ?? 0, height: size.height ?? 0 }) as DOMRect;
    parent.appendChild(el);
    return el;
};

describe("measureReservedSpace", () => {
    afterEach(() => {
        document.body.innerHTML = "";
    });

    it("separates an app's bars above the editor from the editor's own bars", () => {
        // An app's banner and header, above the editor.
        element(document.body, "height", { height: 50 });
        element(document.body, "height", { height: 71 });
        // The app's menu, beside the editor.
        element(document.body, "width", { width: 60 });

        const layout = document.createElement("div");
        document.body.appendChild(layout);
        // The editor's own top bar and sidebar.
        element(layout, "height", { height: 45 });
        element(layout, "width", { width: 300 });

        expect(measureReservedSpace(layout)).toEqual({
            total: { width: 360, height: 166 },
            outside: { width: 60, height: 121 }
        });
    });

    it("counts an element inside another one counted for the same dimension once", () => {
        const layout = document.createElement("div");
        document.body.appendChild(layout);
        const panel = element(layout, "width", { width: 300 });
        element(panel, "width,height", { width: 280, height: 20 });

        expect(measureReservedSpace(layout)).toEqual({
            total: { width: 300, height: 20 },
            outside: { width: 0, height: 0 }
        });
    });

    it("reports nothing outside without a container", () => {
        element(document.body, "height", { height: 50 });

        expect(measureReservedSpace()).toEqual({
            total: { width: 0, height: 50 },
            outside: { width: 0, height: 0 }
        });
    });
});
