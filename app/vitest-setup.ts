import '@testing-library/jest-dom/vitest';

// jsdom lacks matchMedia + requestAnimationFrame, which the responsive/scroll code touches.
const w = globalThis as {
	matchMedia?: (q: string) => MediaQueryList;
	requestAnimationFrame?: (cb: FrameRequestCallback) => number;
	cancelAnimationFrame?: (h: number) => void;
};
const noop = (): undefined => undefined;
if (typeof w.matchMedia !== 'function') {
	w.matchMedia = (query: string): MediaQueryList =>
		({
			matches: false,
			media: query,
			onchange: null,
			addListener: noop,
			removeListener: noop,
			addEventListener: noop,
			removeEventListener: noop,
			dispatchEvent: () => false
		}) as MediaQueryList;
}
if (typeof w.requestAnimationFrame !== 'function') {
	w.requestAnimationFrame = (cb: FrameRequestCallback): number => {
		cb(0);
		return 0;
	};
	w.cancelAnimationFrame = noop;
}
