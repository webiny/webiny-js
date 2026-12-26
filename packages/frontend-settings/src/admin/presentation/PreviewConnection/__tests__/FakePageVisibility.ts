import type { PageVisibility } from "../abstractions.js";

export class FakePageVisibility implements PageVisibility.Interface {
    private visible = true;
    private listeners = new Set<(visible: boolean) => void>();

    get listenerCount(): number {
        return this.listeners.size;
    }

    isVisible(): boolean {
        return this.visible;
    }

    onChange(listener: (visible: boolean) => void): () => void {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    hide(): void {
        this.set(false);
    }

    show(): void {
        this.set(true);
    }

    private set(visible: boolean): void {
        this.visible = visible;
        this.listeners.forEach(listener => listener(visible));
    }
}
