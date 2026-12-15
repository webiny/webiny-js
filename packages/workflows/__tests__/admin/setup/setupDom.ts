import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

class ResizeObserverStub {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

if (typeof Element !== "undefined") {
    Element.prototype.scrollIntoView = () => undefined;
}

afterEach(() => {
    cleanup();
});
