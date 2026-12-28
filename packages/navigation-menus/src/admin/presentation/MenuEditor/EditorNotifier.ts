export interface EditorNotifierAction {
    text: string;
    onClick(): void;
}

export interface EditorNotifier {
    success(message: string): void;
    error(message: string): void;
    errorWithAction(message: string, action: EditorNotifierAction): void;
    infoWithAction(title: string, message: string, action: EditorNotifierAction): void;
    copyText(text: string): Promise<void>;
}
