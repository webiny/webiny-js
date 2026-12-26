// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ToastInteraction } from "./ToastInteraction.js";

describe("ToastInteraction.isIn", () => {
    it("is true for a click inside the toast stack", () => {
        const toaster = document.createElement("section");
        toaster.setAttribute("data-sonner-toaster", "");
        const close = document.createElement("button");
        toaster.appendChild(close);
        document.body.appendChild(toaster);

        expect(ToastInteraction.isIn(close)).toBe(true);
        toaster.remove();
    });

    it("is false for a click anywhere else and for no target", () => {
        const page = document.createElement("div");
        document.body.appendChild(page);

        expect(ToastInteraction.isIn(page)).toBe(false);
        expect(ToastInteraction.isIn(null)).toBe(false);
        page.remove();
    });
});
