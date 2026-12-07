import { createServer } from "node:http";
import { LoopbackListener as Abstraction } from "./abstractions.js";
import { HttpLoopbackSession } from "./HttpLoopbackSession.js";

/*
 * Binds to the IPv4 loopback literal, never `localhost` (RFC 8252 §8.3), on a port the OS picks,
 * so two logins at once don't collide.
 */
class HttpLoopbackListener implements Abstraction.Interface {
    async start(): Promise<Abstraction.Session> {
        const server = createServer();
        await new Promise<void>((resolve, reject) => {
            server.once("error", reject);
            server.listen(0, "127.0.0.1", () => resolve());
        });
        return new HttpLoopbackSession(server);
    }
}

export const LoopbackListener = Abstraction.createImplementation({
    implementation: HttpLoopbackListener,
    dependencies: []
});
