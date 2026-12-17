import { beforeEach, describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { PreviewConnectionFeature } from "./feature.js";
import { OriginProbe } from "./abstractions.js";
import { Scheduler } from "./abstractions.js";
import { PageVisibility } from "./abstractions.js";
import type { PreviewConnectionPresenter } from "./abstractions.js";
import { FakeOriginProbe } from "./__tests__/FakeOriginProbe.js";
import { FakeScheduler } from "./__tests__/FakeScheduler.js";
import { FakePageVisibility } from "./__tests__/FakePageVisibility.js";

const URL_A = "http://localhost:3000/about?wb.preview=1&ts=1";
const URL_A_RELOADED = "http://localhost:3000/about?wb.preview=1&ts=2";
const ORIGIN_A = "http://localhost:3000";
const URL_B = "https://wb-demo.webiny.com/about?wb.preview=1";

const flushPromises = () => new Promise(resolve => setTimeout(resolve, 0));

describe("PreviewConnectionPresenter", () => {
    let container: Container;
    let probe: FakeOriginProbe;
    let scheduler: FakeScheduler;
    let visibility: FakePageVisibility;
    let reload: ReturnType<typeof vi.fn>;
    let presenter: PreviewConnectionPresenter.Interface;

    beforeEach(() => {
        probe = new FakeOriginProbe();
        scheduler = new FakeScheduler();
        visibility = new FakePageVisibility();
        reload = vi.fn();

        container = new Container();
        PreviewConnectionFeature.register(container);
        container.registerInstance(OriginProbe, probe);
        container.registerInstance(Scheduler, scheduler);
        container.registerInstance(PageVisibility, visibility);

        presenter = PreviewConnectionFeature.resolve(container).presenter;
        presenter.init({ reload });
    });

    // Loads a URL and lets the probe answer.
    const load = async (url: string) => {
        presenter.load(url);
        await flushPromises();
    };

    const connect = async () => {
        await load(URL_A);
        presenter.markConnected();
        await flushPromises();
    };

    const becomeUnreachable = async () => {
        probe.reachable = false;
        await load(URL_A);
        expect(presenter.vm.status).toBe("unreachable");
    };

    describe("on load", () => {
        it("starts out connecting, with the origin of the preview URL", () => {
            presenter.load(URL_A);

            expect(presenter.vm).toMatchObject({
                status: "connecting",
                origin: ORIGIN_A,
                lost: false
            });
            expect(probe.calls).toEqual([ORIGIN_A]);
        });

        it("is connected once the frontend sends its handshake", async () => {
            await load(URL_A);
            presenter.markConnected();

            expect(presenter.vm.status).toBe("connected");
        });

        it("is unreachable as soon as the probe is refused, without waiting for the timeout", async () => {
            probe.reachable = false;
            await load(URL_A);

            expect(presenter.vm).toMatchObject({
                status: "unreachable",
                origin: ORIGIN_A,
                lost: false
            });
        });

        it("keeps waiting for the handshake when the origin answers", async () => {
            await load(URL_A);

            expect(presenter.vm.status).toBe("connecting");
        });

        it("is unresponsive when nothing handshakes within 15 seconds", async () => {
            await load(URL_A);

            await scheduler.advance(14999);
            expect(presenter.vm.status).toBe("connecting");

            await scheduler.advance(1);
            expect(presenter.vm.status).toBe("unresponsive");
        });

        it("doesn't let the handshake timeout overwrite unreachable", async () => {
            await becomeUnreachable();

            await scheduler.advance(15000);

            expect(presenter.vm.status).toBe("unreachable");
        });

        it("doesn't probe an empty or invalid URL, and still times out", async () => {
            await load("not a url");

            expect(probe.calls).toEqual([]);
            expect(presenter.vm.origin).toBe("");

            await scheduler.advance(15000);
            expect(presenter.vm.status).toBe("unresponsive");
        });
    });

    describe("the handshake decides", () => {
        it("clears unreachable when the handshake arrives late", async () => {
            await becomeUnreachable();

            presenter.markConnected();

            expect(presenter.vm.status).toBe("connected");
            // Polling stopped: only the first heartbeat ran.
            expect(scheduler.pendingDelays).toEqual([]);
        });

        it("clears unresponsive when the handshake arrives late", async () => {
            await load(URL_A);
            await scheduler.advance(15000);
            expect(presenter.vm.status).toBe("unresponsive");

            presenter.markConnected();

            expect(presenter.vm.status).toBe("connected");
        });

        it("stays connected when a refused probe answers after the handshake", async () => {
            probe.holding = true;
            presenter.load(URL_A);
            presenter.markConnected();

            probe.answerOldest(false);
            await flushPromises();

            expect(presenter.vm.status).toBe("connected");
        });

        it("ignores a second handshake", async () => {
            await connect();
            const calls = probe.calls.length;

            presenter.markConnected();
            await flushPromises();

            expect(probe.calls.length).toBe(calls);
        });
    });

    describe("polling while unreachable", () => {
        it("backs off from 2 seconds, doubling up to a 30 second cap", async () => {
            await becomeUnreachable();
            const delays: number[] = [];

            for (let i = 0; i < 7; i++) {
                const [delay] = scheduler.pendingDelays;
                delays.push(delay);
                await scheduler.advance(delay);
            }

            expect(delays).toEqual([2000, 4000, 8000, 16000, 30000, 30000, 30000]);
            // One probe on load, then one per poll.
            expect(probe.calls.length).toBe(8);
            expect(reload).not.toHaveBeenCalled();
        });

        it("reloads the preview once when the origin answers, and stops polling", async () => {
            await becomeUnreachable();
            await scheduler.advance(2000);

            probe.reachable = true;
            await scheduler.advance(4000);

            expect(reload).toHaveBeenCalledTimes(1);
            expect(scheduler.pendingCount).toBe(0);

            await scheduler.advance(120000);
            expect(reload).toHaveBeenCalledTimes(1);
        });

        it("waits 30 seconds for the handshake after a reload the recovery caused", async () => {
            await becomeUnreachable();
            probe.reachable = true;
            await scheduler.advance(2000);
            expect(reload).toHaveBeenCalledTimes(1);

            // The host reloads the preview and loads the new URL.
            await load(URL_A_RELOADED);
            expect(presenter.vm.status).toBe("connecting");

            await scheduler.advance(15000);
            expect(presenter.vm.status).toBe("connecting");

            await scheduler.advance(15000);
            expect(presenter.vm.status).toBe("unresponsive");
        });

        it("goes back to a 15 second timeout on the load after that", async () => {
            await becomeUnreachable();
            probe.reachable = true;
            await scheduler.advance(2000);
            await load(URL_A_RELOADED);
            await load(URL_A);

            await scheduler.advance(15000);

            expect(presenter.vm.status).toBe("unresponsive");
        });

        it("doesn't poll while unresponsive, so it never reloads in a loop", async () => {
            await load(URL_A);
            await scheduler.advance(15000);
            expect(presenter.vm.status).toBe("unresponsive");
            const calls = probe.calls.length;

            await scheduler.advance(120000);

            expect(scheduler.pendingCount).toBe(0);
            expect(probe.calls.length).toBe(calls);
            expect(reload).not.toHaveBeenCalled();
        });

        it("pauses while the page is hidden and probes at once when it's shown again", async () => {
            await becomeUnreachable();
            const calls = probe.calls.length;

            visibility.hide();
            await scheduler.advance(120000);
            expect(scheduler.pendingCount).toBe(0);
            expect(probe.calls.length).toBe(calls);

            probe.reachable = true;
            visibility.show();
            await flushPromises();

            expect(probe.calls.length).toBe(calls + 1);
            expect(reload).toHaveBeenCalledTimes(1);
        });

        it("doesn't start polling while the page is hidden", async () => {
            visibility.hide();
            await becomeUnreachable();

            expect(scheduler.pendingCount).toBe(0);

            visibility.show();
            await flushPromises();

            expect(probe.calls.length).toBe(2);
            expect(scheduler.pendingDelays).toEqual([4000]);
        });

        it("doesn't probe on show when nothing was paused", async () => {
            await load(URL_A);
            const calls = probe.calls.length;

            visibility.hide();
            visibility.show();
            await flushPromises();

            expect(probe.calls.length).toBe(calls);
        });
    });

    describe("losing the connection", () => {
        it("probes the origin at once when connected, then every 15 seconds", async () => {
            await connect();

            expect(probe.calls.length).toBe(2);
            expect(scheduler.pendingDelays).toEqual([15000]);

            await scheduler.advance(15000);
            expect(probe.calls.length).toBe(3);
            expect(presenter.vm.status).toBe("connected");
        });

        it("is unreachable and lost after two failed heartbeats in a row", async () => {
            await connect();
            probe.reachable = false;

            await scheduler.advance(15000);
            expect(presenter.vm.status).toBe("connected");
            expect(scheduler.pendingDelays).toEqual([2000]);

            await scheduler.advance(2000);
            expect(presenter.vm).toMatchObject({
                status: "unreachable",
                origin: ORIGIN_A,
                lost: true
            });
        });

        it("polls once the connection is lost, and reloads when the frontend is back", async () => {
            await connect();
            probe.reachable = false;
            await scheduler.advance(17000);
            expect(scheduler.pendingDelays).toEqual([2000]);

            probe.reachable = true;
            await scheduler.advance(2000);

            expect(reload).toHaveBeenCalledTimes(1);
        });

        it("stays connected when one heartbeat fails and the next gets through", async () => {
            await connect();
            probe.reachable = false;
            await scheduler.advance(15000);

            probe.reachable = true;
            await scheduler.advance(2000);
            expect(presenter.vm.status).toBe("connected");

            probe.reachable = false;
            await scheduler.advance(15000);
            expect(presenter.vm.status).toBe("connected");
        });

        it("stops the heartbeat when the probe can't see an origin that handshook", async () => {
            probe.reachable = false;
            await load(URL_A);
            presenter.markConnected();
            await flushPromises();

            expect(scheduler.pendingCount).toBe(0);

            await scheduler.advance(120000);
            expect(presenter.vm).toMatchObject({
                status: "connected",
                origin: ORIGIN_A,
                lost: false
            });
        });

        it("pauses the heartbeat while the page is hidden", async () => {
            await connect();
            const calls = probe.calls.length;

            visibility.hide();
            await scheduler.advance(120000);
            expect(probe.calls.length).toBe(calls);

            probe.reachable = false;
            visibility.show();
            await flushPromises();
            expect(probe.calls.length).toBe(calls + 1);
            expect(scheduler.pendingDelays).toEqual([2000]);
        });

        it("keeps saying the connection was lost across retries, until it connects again", async () => {
            await connect();
            probe.reachable = false;
            await scheduler.advance(17000);

            presenter.retry();
            await load(URL_A_RELOADED);
            expect(presenter.vm).toMatchObject({
                status: "unreachable",
                origin: ORIGIN_A,
                lost: true
            });

            presenter.markConnected();
            expect(presenter.vm.lost).toBe(false);
        });

        it("forgets a lost connection when a different origin loads", async () => {
            await connect();
            probe.reachable = false;
            await scheduler.advance(17000);

            await load(URL_B);

            expect(presenter.vm).toMatchObject({
                status: "unreachable",
                origin: "https://wb-demo.webiny.com",
                lost: false
            });
        });
    });

    describe("loading again", () => {
        it("starts over from any status", async () => {
            await load(URL_A);
            await scheduler.advance(15000);
            expect(presenter.vm.status).toBe("unresponsive");

            await load(URL_B);

            expect(presenter.vm).toMatchObject({
                status: "connecting",
                origin: "https://wb-demo.webiny.com",
                lost: false
            });
        });

        it("ignores a probe that answers for an earlier load", async () => {
            probe.holding = true;
            presenter.load(URL_A);
            presenter.load(URL_A_RELOADED);

            probe.answerOldest(false);
            await flushPromises();
            expect(presenter.vm.status).toBe("connecting");

            probe.answerOldest(false);
            await flushPromises();
            expect(presenter.vm.status).toBe("unreachable");
        });

        it("drops the earlier load's handshake timeout", async () => {
            await load(URL_A);
            await scheduler.advance(10000);
            await load(URL_A_RELOADED);

            await scheduler.advance(10000);

            expect(presenter.vm.status).toBe("connecting");
            expect(scheduler.pendingDelays).toEqual([5000]);
        });
    });

    it("asks the host to reload on retry", async () => {
        await becomeUnreachable();

        presenter.retry();

        expect(reload).toHaveBeenCalledTimes(1);
    });

    describe("the message", () => {
        const DOCS_URL = "https://webiny.link/wb-frontend";

        it("has nothing to say while connecting or connected", async () => {
            await load(URL_A);
            expect(presenter.vm.message).toBeNull();

            presenter.markConnected();
            expect(presenter.vm.message).toBeNull();
        });

        it("says no frontend was detected, and names the origin", async () => {
            await becomeUnreachable();

            expect(presenter.vm.message).toEqual({
                title: "No frontend detected",
                beforeOrigin:
                    "The editor shows your pages through your own frontend, and nothing is running at",
                origin: ORIGIN_A,
                afterOrigin: ". Start it and the preview loads on its own.",
                docsUrl: DOCS_URL
            });
        });

        it("says the connection was lost when a connected frontend went away", async () => {
            await connect();
            probe.reachable = false;
            await scheduler.advance(17000);

            expect(presenter.vm.message).toEqual({
                title: "Lost connection to the frontend",
                beforeOrigin: "The frontend at",
                origin: ORIGIN_A,
                afterOrigin:
                    " stopped answering. Start it again and the preview reloads on its own.",
                docsUrl: DOCS_URL
            });
        });

        it("says the frontend didn't connect when something answers without the handshake", async () => {
            await load(URL_A);
            await scheduler.advance(15000);

            expect(presenter.vm.message).toEqual({
                title: "Frontend didn't connect",
                beforeOrigin: "Something is running at",
                origin: ORIGIN_A,
                afterOrigin:
                    ", but it never connected to the editor. Make sure the Website Builder SDK is set up in that app.",
                docsUrl: DOCS_URL
            });
        });

        it("clears once the frontend connects late", async () => {
            await load(URL_A);
            await scheduler.advance(15000);
            expect(presenter.vm.message).not.toBeNull();

            presenter.markConnected();

            expect(presenter.vm.message).toBeNull();
        });
    });

    it("leaves nothing running after dispose", async () => {
        await becomeUnreachable();
        probe.holding = true;
        await scheduler.advance(2000);
        expect(visibility.listenerCount).toBe(1);

        presenter.dispose();
        probe.answerOldest(true);
        await flushPromises();

        expect(scheduler.pendingCount).toBe(0);
        expect(visibility.listenerCount).toBe(0);
        expect(presenter.vm).toMatchObject({ status: "connecting", origin: "", lost: false });

        await scheduler.advance(120000);
        expect(reload).not.toHaveBeenCalled();
    });

    it("gives every preview its own presenter", () => {
        const other = PreviewConnectionFeature.resolve(container).presenter;

        expect(other).not.toBe(presenter);
    });
});
