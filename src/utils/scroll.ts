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

  container.scrollTo({
    left: Math.max(0, left),
    behavior: "auto",
  });
}
