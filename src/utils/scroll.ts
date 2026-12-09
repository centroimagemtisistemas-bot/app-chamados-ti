export function scrollItemToHorizontalCenter(
  container: HTMLElement | null,
  item: HTMLElement | null,
): void {
  if (!container || !item) return;

  const containerRect = container.getBoundingClientRect();
  const itemRect = item.getBoundingClientRect();
  const left =
    container.scrollLeft +
    itemRect.left -
    containerRect.left -
    (container.clientWidth - itemRect.width) / 2;
  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  container.scrollTo({
    left: Math.max(0, left),
    behavior: prefersReducedMotion ? "auto" : "smooth",
  });
}
