export class NotOnCloudflareYetError extends Error {
    constructor(feature: string) {
        super(`${feature} not available on Cloudflare yet.`);
        this.name = "NotOnCloudflareYetError";
    }
}
