/**
 * @vitest-environment jsdom
 */
import React from "react";
import { cleanup } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { MAKE_ROOM_FOR_BANNER } from "@webiny/app-admin";
import { Container } from "./Container.js";

vi.mock("@webiny/app-admin", () => ({
    BannerBar: () => <div data-testid={"banner-bar"} />,
    MAKE_ROOM_FOR_BANNER: "makes-room"
}));

afterEach(() => {
    cleanup();
});

describe("Container", () => {
    it("shows the admin's banner bar above the editor that covers it, and makes room for it", () => {
        render(<Container data-testid={"container"}>Editor</Container>);

        const container = screen.getByTestId("container");
        expect(container.firstElementChild).toBe(screen.getByTestId("banner-bar"));
        expect(container.className).toContain(MAKE_ROOM_FOR_BANNER);
    });

    it("leaves the bar to the admin layout when it's inside it", () => {
        render(<Container fullScreen={false}>Editor</Container>);

        expect(screen.queryByTestId("banner-bar")).toBeNull();
    });
});
