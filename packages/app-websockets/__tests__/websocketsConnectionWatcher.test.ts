import { describe, it, expect, beforeEach } from "vitest";
import { createWebsocketsSubscriptionManager } from "~/domain/WebsocketsSubscriptionManager.js";
import { WebsocketsConnectionWatcher } from "~/domain/WebsocketsConnectionWatcher.js";

const openEvent = () => new Event("open");
const closeEvent = () => new CloseEvent("close");

describe("WebsocketsSubscriptionManager", () => {
    it("should call each callback only for its own event", async () => {
        const manager = createWebsocketsSubscriptionManager();
        const calls: string[] = [];
        const opened = manager.onOpen(() => void calls.push("open"));
        manager.onClose(() => void calls.push("close"));

        await manager.triggerOnOpen(openEvent());
        expect(calls).toEqual(["open"]);
        await manager.triggerOnClose(closeEvent());
        expect(calls).toEqual(["open", "close"]);

        opened.off();
        await manager.triggerOnOpen(openEvent());
        expect(calls).toEqual(["open", "close"]);
    });
});

describe("WebsocketsConnectionWatcher", () => {
    let manager = createWebsocketsSubscriptionManager();
    let isConnected = false;
    let changes: boolean[] = [];

    const watch = () => {
        return WebsocketsConnectionWatcher.start({
            subscriptionManager: manager,
            isConnected: () => isConnected,
            onChange: value => void changes.push(value)
        });
    };

    beforeEach(() => {
        manager = createWebsocketsSubscriptionManager();
        isConnected = false;
        changes = [];
    });

    it("should tell when the connection opens, drops and opens again", async () => {
        const watcher = watch();

        isConnected = true;
        await manager.triggerOnOpen(openEvent());
        isConnected = false;
        await manager.triggerOnClose(closeEvent());
        // An attempt to reconnect that failed.
        await manager.triggerOnClose(closeEvent());
        isConnected = true;
        await manager.triggerOnOpen(openEvent());
        expect(changes).toEqual([true, false, true]);

        watcher.stop();
        isConnected = false;
        await manager.triggerOnClose(closeEvent());
        expect(changes).toEqual([true, false, true]);
    });

    it("should ignore an old socket that closes while the new one is open", async () => {
        watch();
        isConnected = true;
        await manager.triggerOnOpen(openEvent());
        await manager.triggerOnClose(closeEvent());
        expect(changes).toEqual([true]);
    });
});
