import { HostResolver } from "./abstractions.js";
import { HttpsTransport } from "./abstractions.js";
import { RemoteFileDownloader as Abstraction } from "./abstractions.js";
import { FileDownload } from "./FileDownload.js";

class HttpsRemoteFileDownloaderImpl implements Abstraction.Interface {
    constructor(
        private resolver: HostResolver.Interface,
        private transport: HttpsTransport.Interface
    ) {}

    download(params: Abstraction.Params) {
        const download = new FileDownload(this.resolver, this.transport, params);
        return download.run();
    }
}

export const HttpsRemoteFileDownloader = Abstraction.createImplementation({
    implementation: HttpsRemoteFileDownloaderImpl,
    dependencies: [HostResolver, HttpsTransport]
});
