/** Stable selected snapshot prevents unrelated token frames from rendering a row. */
export declare function useSelected<T>(subscribe: (listener: () => void) => () => void, select: () => T): T;
/** Mount a single deduplicated <style> node in document.head per stylesheet id. */
export declare function useStylesheet(id: string, css: string): void;
export declare function formatElapsed(ms: number): string;
/** Live 1-second ticker for active Workers; returns undefined when inactive. */
export declare function useElapsed(startedAt: number | undefined, active: boolean): string | undefined;
