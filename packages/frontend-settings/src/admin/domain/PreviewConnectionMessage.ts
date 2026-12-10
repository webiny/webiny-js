import type { PreviewConnectionStatus } from "~/admin/presentation/PreviewConnection/abstractions.js";
import type { IPreviewConnectionMessageVm } from "~/admin/presentation/PreviewConnection/abstractions.js";

/**
 * What the editor tells the user when its preview has no frontend to talk to. The description names
 * the origin, so it comes in two parts around it. `afterOrigin` starts with its own punctuation.
 */
export class PreviewConnectionMessage {
    // Where to read how to set up a frontend. A short link, so the docs can move without a release.
    static readonly SETUP_DOCS_URL = "https://webiny.link/wb-frontend";

    private constructor(
        readonly title: string,
        readonly beforeOrigin: string,
        readonly origin: string,
        readonly afterOrigin: string
    ) {}

    // `null` while the preview is connecting or connected: there's nothing to explain.
    static from(
        status: PreviewConnectionStatus,
        origin: string,
        lost: boolean
    ): PreviewConnectionMessage | null {
        if (status === "unreachable" && lost) {
            return new PreviewConnectionMessage(
                "Lost connection to the frontend",
                "The frontend at",
                origin,
                " stopped answering. Start it again and the preview reloads on its own."
            );
        }
        if (status === "unreachable") {
            return new PreviewConnectionMessage(
                "No frontend detected",
                "The editor shows your pages through your own frontend, and nothing is running at",
                origin,
                ". Start it and the preview loads on its own."
            );
        }
        if (status === "unresponsive") {
            return new PreviewConnectionMessage(
                "Frontend didn't connect",
                "Something is running at",
                origin,
                ", but it never connected to the editor. Make sure the Website Builder SDK is set up in that app."
            );
        }
        return null;
    }

    toVm(): IPreviewConnectionMessageVm {
        return {
            title: this.title,
            beforeOrigin: this.beforeOrigin,
            origin: this.origin,
            afterOrigin: this.afterOrigin,
            docsUrl: PreviewConnectionMessage.SETUP_DOCS_URL
        };
    }
}
