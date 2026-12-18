/**
 * How long the preview connection waits for each signal.
 */
export class PreviewConnectionTimings {
    /**
     * How long to wait for the frontend's handshake after the preview loads. Generous, because a dev
     * server compiles a page on its first request.
     */
    static readonly HANDSHAKE_TIMEOUT_MS = 15000;

    /**
     * The handshake timeout after a preview reload that followed the frontend coming back. A dev
     * server that was just started is cold, and its first compile is the slowest one.
     */
    static readonly HANDSHAKE_TIMEOUT_AFTER_RECOVERY_MS = 30000;

    // How often a connected frontend is probed, to notice that it went away.
    static readonly HEARTBEAT_INTERVAL_MS = 15000;

    // How soon a failed heartbeat is checked again before the connection counts as lost.
    static readonly HEARTBEAT_CONFIRM_MS = 2000;

    // Failed heartbeats in a row that mean the connection is lost.
    static readonly HEARTBEAT_FAILURES_TO_LOSE = 2;
}
