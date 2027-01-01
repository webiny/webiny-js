// The API runs in Durable Objects, but a Worker that holds their class needs a handler of its own.
export const apiWorker = {
    async fetch(): Promise<Response> {
        return new Response("Not found", { status: 404 });
    }
};
