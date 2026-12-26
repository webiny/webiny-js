import { makeAutoObservable } from "mobx";
import { PreviewConnectionPresenter as PresenterAbstraction } from "./abstractions.js";
import { OriginProbe } from "./abstractions.js";
import { Scheduler } from "./abstractions.js";
import { PageVisibility } from "./abstractions.js";
import { PreviewOrigin } from "~/admin/domain/PreviewOrigin.js";
import { ReachabilityBackoff } from "~/admin/domain/ReachabilityBackoff.js";
import { PreviewConnectionTimings } from "~/admin/domain/PreviewConnectionTimings.js";
import { PreviewConnectionMessage } from "~/admin/domain/PreviewConnectionMessage.js";

type Machinery =
    | "host"
    | "generation"
    | "recovering"
    | "handshakeTask"
    | "watchTask"
    | "watchPaused"
    | "backoff"
    | "heartbeatTrusted"
    | "heartbeatFailures"
    | "stopWatchingVisibility";

/**
 * Tells whether the preview is talking to a frontend, and if not, why not.
 *
 * Two signals. The handshake decides: only a frontend with the SDK set up sends it, and it wins in
 * every state. The probe is for speed: a refused connection says "nothing is listening" within
 * milliseconds, where the handshake would take its whole timeout to say anything.
 *
 * While the origin is unreachable it is probed with a backoff, and the preview is reloaded once it
 * answers. While connected it is probed now and then, to notice a frontend that went away. Both
 * pause while the page is hidden.
 */
class PreviewConnectionPresenterImpl implements PresenterAbstraction.Interface {
    private status: PresenterAbstraction.Status = "connecting";
    private origin = PreviewOrigin.empty();
    private lost = false;

    private host: PresenterAbstraction.Host | null = null;
    // Bumped on every restart, so a probe that answers late for an earlier load is ignored.
    private generation = 0;
    // Set when the preview was reloaded because the frontend came back.
    private recovering = false;
    private handshakeTask: Scheduler.Task | null = null;
    // The next poll while unreachable, or the next heartbeat while connected.
    private watchTask: Scheduler.Task | null = null;
    private watchPaused = false;
    private backoff = ReachabilityBackoff.start();
    // Whether a heartbeat got through during this connection. Until one has, failures don't count.
    private heartbeatTrusted = false;
    private heartbeatFailures = 0;
    private stopWatchingVisibility: (() => void) | null = null;

    constructor(
        private probe: OriginProbe.Interface,
        private scheduler: Scheduler.Interface,
        private visibility: PageVisibility.Interface
    ) {
        makeAutoObservable<PreviewConnectionPresenterImpl, Machinery>(this, {
            host: false,
            generation: false,
            recovering: false,
            handshakeTask: false,
            watchTask: false,
            watchPaused: false,
            backoff: false,
            heartbeatTrusted: false,
            heartbeatFailures: false,
            stopWatchingVisibility: false
        });
    }

    get vm(): PresenterAbstraction.ViewModel {
        const origin = this.origin.toString();
        const message = PreviewConnectionMessage.from(this.status, origin, this.lost);

        return {
            status: this.status,
            origin,
            lost: this.lost,
            message: message ? message.toVm() : null
        };
    }

    init(host: PresenterAbstraction.Host): void {
        this.host = host;
        if (this.stopWatchingVisibility) {
            return;
        }
        this.stopWatchingVisibility = this.visibility.onChange(visible => {
            this.onVisibilityChange(visible);
        });
    }

    load(url: string): void {
        const origin = PreviewOrigin.fromUrl(url);
        if (!origin.equals(this.origin)) {
            this.lost = false;
        }
        this.origin = origin;

        let timeout = PreviewConnectionTimings.HANDSHAKE_TIMEOUT_MS;
        if (this.recovering) {
            timeout = PreviewConnectionTimings.HANDSHAKE_TIMEOUT_AFTER_RECOVERY_MS;
        }
        this.recovering = false;

        this.restart();
        this.status = "connecting";
        this.handshakeTask = this.scheduler.schedule(timeout, () => this.onHandshakeTimeout());

        if (origin.isEmpty()) {
            return;
        }
        this.probeOrigin(reachable => this.onLoadProbed(reachable));
    }

    markConnected(): void {
        if (this.status === "connected") {
            return;
        }
        this.cancelHandshake();
        this.cancelWatch();
        this.status = "connected";
        this.lost = false;
        this.backoff = ReachabilityBackoff.start();
        this.heartbeatTrusted = false;
        this.heartbeatFailures = 0;

        if (this.origin.isEmpty()) {
            return;
        }
        // The first heartbeat goes out at once: it tells whether the probe can see this origin.
        this.heartbeat();
    }

    retry(): void {
        this.host?.reload();
    }

    dispose(): void {
        this.stopWatchingVisibility?.();
        this.stopWatchingVisibility = null;
        this.restart();
        this.host = null;
        this.recovering = false;
        this.status = "connecting";
        this.origin = PreviewOrigin.empty();
        this.lost = false;
    }

    private restart(): void {
        this.generation++;
        this.cancelHandshake();
        this.cancelWatch();
    }

    private probeOrigin(onResult: (reachable: boolean) => void): void {
        const generation = this.generation;
        const origin = this.origin.toString();

        void this.probe.isReachable(origin).then(reachable => {
            if (generation !== this.generation) {
                return;
            }
            onResult(reachable);
        });
    }

    private onLoadProbed(reachable: boolean): void {
        // A reachable origin says nothing yet: only the handshake tells a frontend from anything else.
        if (reachable || this.status !== "connecting") {
            return;
        }
        this.becomeUnreachable();
    }

    private onHandshakeTimeout(): void {
        this.handshakeTask = null;
        // `unreachable` says more about the problem, so the timeout never overwrites it.
        if (this.status !== "connecting") {
            return;
        }
        this.status = "unresponsive";
    }

    private becomeUnreachable(): void {
        this.cancelHandshake();
        this.cancelWatch();
        this.status = "unreachable";
        this.backoff = ReachabilityBackoff.start();
        this.scheduleWatch(this.backoff.delay);
    }

    private scheduleWatch(delayMs: number): void {
        if (!this.visibility.isVisible()) {
            this.watchPaused = true;
            return;
        }
        this.watchTask = this.scheduler.schedule(delayMs, () => this.runWatch());
    }

    private runWatch(): void {
        this.watchTask = null;
        if (this.status === "unreachable") {
            this.poll();
            return;
        }
        if (this.status === "connected") {
            this.heartbeat();
        }
    }

    // Only while unreachable. An origin that answers without a handshake would reload in a loop.
    private poll(): void {
        this.probeOrigin(reachable => this.onPolled(reachable));
    }

    private onPolled(reachable: boolean): void {
        if (this.status !== "unreachable") {
            return;
        }
        if (reachable) {
            this.recover();
            return;
        }
        this.backoff = this.backoff.next();
        this.scheduleWatch(this.backoff.delay);
    }

    // The frontend is back: reload the preview, once. The host's `load()` starts detection over.
    private recover(): void {
        this.recovering = true;
        this.host?.reload();
    }

    private heartbeat(): void {
        this.probeOrigin(reachable => this.onHeartbeat(reachable));
    }

    private onHeartbeat(reachable: boolean): void {
        if (this.status !== "connected") {
            return;
        }
        if (reachable) {
            this.heartbeatTrusted = true;
            this.heartbeatFailures = 0;
            this.scheduleWatch(PreviewConnectionTimings.HEARTBEAT_INTERVAL_MS);
            return;
        }
        /*
         * The frontend handshook from this origin, yet the probe can't reach it: CSP, mixed content
         * or an ad blocker is in the way. Its failures mean nothing, so stop probing.
         */
        if (!this.heartbeatTrusted) {
            return;
        }
        this.heartbeatFailures++;
        if (this.heartbeatFailures < PreviewConnectionTimings.HEARTBEAT_FAILURES_TO_LOSE) {
            this.scheduleWatch(PreviewConnectionTimings.HEARTBEAT_CONFIRM_MS);
            return;
        }
        this.lost = true;
        this.becomeUnreachable();
    }

    private onVisibilityChange(visible: boolean): void {
        if (!visible) {
            if (this.watchTask) {
                this.watchTask.cancel();
                this.watchTask = null;
                this.watchPaused = true;
            }
            return;
        }
        if (!this.watchPaused) {
            return;
        }
        // Back in view: check now rather than waiting out the rest of the delay.
        this.watchPaused = false;
        this.runWatch();
    }

    private cancelHandshake(): void {
        this.handshakeTask?.cancel();
        this.handshakeTask = null;
    }

    private cancelWatch(): void {
        this.watchTask?.cancel();
        this.watchTask = null;
        this.watchPaused = false;
    }
}

export const PreviewConnectionPresenter = PresenterAbstraction.createImplementation({
    implementation: PreviewConnectionPresenterImpl,
    dependencies: [OriginProbe, Scheduler, PageVisibility]
});
