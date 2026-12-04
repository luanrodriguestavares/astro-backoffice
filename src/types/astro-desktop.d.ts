export {};

declare global {
    interface Window {
        astroDesktop?: {
            getVersion(): Promise<string>;
            platform: string;
            reload(): Promise<boolean>;
        };
    }
}
