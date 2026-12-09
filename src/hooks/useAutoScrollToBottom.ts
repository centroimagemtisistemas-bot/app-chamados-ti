import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

const NEAR_BOTTOM_THRESHOLD_PX = 120;

export function useAutoScrollToBottom(
  containerRef: RefObject<HTMLDivElement | null>,
  contentId: string | undefined,
  itemCount: number | undefined
): void {
  const previousContentIdRef = useRef<string | undefined>(undefined);
  const previousItemCountRef = useRef<number | undefined>(undefined);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isNewConversation = previousContentIdRef.current !== contentId;
    const hasNewMessage =
      !isNewConversation &&
      typeof itemCount === 'number' &&
      typeof previousItemCountRef.current === 'number' &&
      itemCount > previousItemCountRef.current;

    if (isNewConversation || hasNewMessage) {
      container.scrollTop = container.scrollHeight;
    }

    previousContentIdRef.current = contentId;
    previousItemCountRef.current = itemCount;
  }, [containerRef, contentId, itemCount]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let animationFrame = 0;
    const resizeObserver = new ResizeObserver(() => {
      const distanceFromBottom =
        container.scrollHeight - container.scrollTop - container.clientHeight;

      if (distanceFromBottom > NEAR_BOTTOM_THRESHOLD_PX) return;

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