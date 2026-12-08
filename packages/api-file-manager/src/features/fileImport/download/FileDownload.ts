import { Result } from "@webiny/feature/api";
import { DownloadedFile } from "~/domain/fileImport/DownloadedFile.js";
import { FileImportAddress } from "~/domain/fileImport/FileImportAddress.js";
import { FileImportLimits } from "~/domain/fileImport/FileImportLimits.js";
import type { FileImportUrl } from "~/domain/fileImport/FileImportUrl.js";
import { FileImportHttpStatusError } from "~/domain/fileImport/errors.js";
import { FileImportNetworkError } from "~/domain/fileImport/errors.js";
import { FileImportPrivateAddressError } from "~/domain/fileImport/errors.js";
import { FileImportTimeoutError } from "~/domain/fileImport/errors.js";
import { FileImportTooLargeError } from "~/domain/fileImport/errors.js";
import { FileImportTooManyRedirectsError } from "~/domain/fileImport/errors.js";
import type { FileDownloadError } from "~/domain/fileImport/errors.js";
import type { HostResolver } from "./abstractions.js";
import type { HttpsTransport } from "./abstractions.js";
import type { RemoteFileDownloader } from "./abstractions.js";

type Outcome = Result<DownloadedFile, FileDownloadError>;

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

/**
 * One download, from the first request to the last byte: the redirects it follows, the address
 * each hop connects to, and the size and time it's allowed. Aborting its signal (the timeout) stops
 * whatever it is waiting for.
 */
export class FileDownload {
    private readonly controller = new AbortController();

    constructor(
        private readonly resolver: HostResolver.Interface,
        private readonly transport: HttpsTransport.Interface,
        private readonly params: RemoteFileDownloader.Params
    ) {}

    async run(): Promise<Outcome> {
        const timer = setTimeout(() => this.controller.abort(), this.params.timeoutMs);
        try {
            return await this.follow();
        } catch (error) {
            if (this.controller.signal.aborted) {
                return this.timedOut();
            }
            const message = error instanceof Error ? error.message : String(error);
            const href = this.params.url.toString();
            return Result.fail(new FileImportNetworkError(href, message));
        } finally {
            clearTimeout(timer);
        }
    }

    private async follow(): Promise<Outcome> {
        let current = this.params.url;

        for (let redirects = 0; ; redirects++) {
            const address = await this.checkedAddress(current);
            if (!address) {
                return Result.fail(new FileImportPrivateAddressError(current.toString()));
            }

            const response = await this.untilAborted(
                this.transport.get({
                    url: current.toString(),
                    address: address.toString(),
                    family: address.getFamily(),
                    signal: this.controller.signal
                })
            );

            if (REDIRECT_STATUSES.has(response.statusCode) && response.location) {
                response.discard();
                if (redirects >= FileImportLimits.MAX_REDIRECTS) {
                    const href = this.params.url.toString();
                    const limit = FileImportLimits.MAX_REDIRECTS;
                    return Result.fail(new FileImportTooManyRedirectsError(href, limit));
                }
                const next = current.redirectTo(response.location);
                if (next.isFail()) {
                    return Result.fail(next.error);
                }
                current = next.value;
                continue;
            }

            return this.read(current, response);
        }
    }

    /*
     * The address to connect to: the host itself when it's an IP address, else the first address it
     * resolves to. `null` when the host, or any address it resolves to, isn't public: one private
     * answer is enough to refuse, since a later lookup could return it.
     */
    private async checkedAddress(url: FileImportUrl): Promise<FileImportAddress | null> {
        const hostname = url.hostname();
        const literal = FileImportAddress.parse(hostname);
        if (literal) {
            return literal.isPublic() ? literal : null;
        }

        const resolved = await this.untilAborted(this.resolver.resolve(hostname));
        const addresses: FileImportAddress[] = [];
        for (const entry of resolved) {
            const address = FileImportAddress.parse(entry.address);
            if (!address || !address.isPublic()) {
                return null;
            }
            addresses.push(address);
        }
        return addresses[0] ?? null;
    }

    private async read(url: FileImportUrl, response: HttpsTransport.Response): Promise<Outcome> {
        const href = url.toString();
        if (response.statusCode !== 200) {
            response.discard();
            return Result.fail(new FileImportHttpStatusError(href, response.statusCode));
        }

        const { maxBytes } = this.params;
        if (response.contentLength !== null && response.contentLength > maxBytes) {
            response.discard();
            return Result.fail(new FileImportTooLargeError(href, maxBytes));
        }

        const chunks: Buffer[] = [];
        let size = 0;
        const iterator = response.body[Symbol.asyncIterator]();
        while (true) {
            const next = await this.untilAborted(iterator.next());
            if (next.done) {
                break;
            }
            const chunk = Buffer.from(next.value);
            size += chunk.length;
            if (size > maxBytes) {
                response.discard();
                return Result.fail(new FileImportTooLargeError(href, maxBytes));
            }
            chunks.push(chunk);
        }

        const contents = Buffer.concat(chunks);
        return Result.ok(
            DownloadedFile.from({
                contents,
                contentType: response.contentType,
                fileName: url.fileName(),
                finalUrl: href
            })
        );
    }

    // Rejects as soon as the download times out, whether or not `promise` listens to the signal.
    private untilAborted<T>(promise: Promise<T>): Promise<T> {
        const signal = this.controller.signal;
        if (signal.aborted) {
            return Promise.reject(new Error("aborted"));
        }
        return new Promise<T>((resolve, reject) => {
            const onAbort = () => reject(new Error("aborted"));
            signal.addEventListener("abort", onAbort, { once: true });
            promise.then(
                value => {
                    signal.removeEventListener("abort", onAbort);
                    resolve(value);
                },
                error => {
                    signal.removeEventListener("abort", onAbort);
                    reject(error);
                }
            );
        });
    }

    private timedOut(): Outcome {
        const href = this.params.url.toString();
        return Result.fail(new FileImportTimeoutError(href, this.params.timeoutMs));
    }
}
