// A placeholder for a store that hasn't been looked up yet.
export const SkeletonRow = () => (
  <div class="kp-skeleton" aria-hidden="true">
    <span class="kp-skeleton-chip" />
    <span class="kp-row-text gap-2">
      <span class="kp-skeleton-bar h-2.5 w-[90px]" />
      <span class="kp-skeleton-bar h-2 w-[60px]" />
    </span>
    <span class="kp-skeleton-bar h-3 w-12" />
  </div>
);
