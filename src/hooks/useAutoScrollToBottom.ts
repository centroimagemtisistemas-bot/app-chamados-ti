import { useEffect, useLayoutEffect, type RefObject } from 'react';

export function useAutoScrollToBottom(
  containerRef: RefObject<HTMLDivElement | null>,
  contentId: string | undefined,
  itemCount: number | undefined
): void {
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [containerRef, contentId, itemCount]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let animationFrame = 0;
    const resizeObserver = new ResizeObserver(() => {
      window.cancelAnimationFrame(animationFrame);
      animationFrame = window.requestAnimationFrame(() => {
        container.scrollTop = container.scrollHeight;
      });
    });

    resizeObserver.observe(container);
    return () => {
      resizeObserver.disconnect();
      window.cancelAnimationFrame(animationFrame);
    };
  }, [containerRef, contentId]);
}
