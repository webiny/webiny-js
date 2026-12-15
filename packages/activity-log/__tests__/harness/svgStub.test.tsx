// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { cleanup } from "@testing-library/react";
import { render } from "@testing-library/react";
import { Tag } from "@webiny/admin-ui";

describe("test harness", () => {
    afterEach(() => {
        cleanup();
    });

    it("renders an admin-ui component that draws an `@webiny/icons` svg", () => {
        const view = render(<Tag content={"Published"} onDismiss={() => undefined} />);

        // A missing svg loader makes React throw mid-render, and the thrown message replaces the tag.
        expect(view.getByText("Published")).toBeTruthy();
        expect(view.getByTestId("svg-icon")).toBeTruthy();
    });
});
