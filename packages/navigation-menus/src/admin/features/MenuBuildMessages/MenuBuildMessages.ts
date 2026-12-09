import { MenuBuildMessages as Abstraction } from "./abstractions.js";

class MenuBuildMessagesImpl implements Abstraction.Interface {
    private readonly listeners = new Set<Abstraction.Listener>();

    subscribe(listener: Abstraction.Listener): () => void {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }

    received(groupId: string): void {
        for (const listener of [...this.listeners]) {
            listener(groupId);
        }
    }
}

export const MenuBuildMessages = Abstraction.createImplementation({
    implementation: MenuBuildMessagesImpl,
    dependencies: []
});
