// A Worker has no stdout. Cloudflare collects what is written to the console.
export class ConsoleLogDestination {
    write(line: string): void {
        // oxlint-disable-next-line no-console -- it is where the API's logger writes.
        console.log(line.trimEnd());
    }
}
