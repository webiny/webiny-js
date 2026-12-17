import { PageVisibility } from "./abstractions.js";

class DocumentPageVisibilityImpl implements PageVisibility.Interface {
    isVisible(): boolean {
        return document.visibilityState === "visible";
    }

    onChange(listener: (visible: boolean) => void): () => void {
        const onVisibilityChange = () => listener(this.isVisible());
        document.addEventListener("visibilitychange", onVisibilityChange);
        return () => document.removeEventListener("visibilitychange", onVisibilityChange);
    }
}

export const DocumentPageVisibility = PageVisibility.createImplementation({
    implementation: DocumentPageVisibilityImpl,
    dependencies: []
});
