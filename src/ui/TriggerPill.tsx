import { CheckIcon, RotateCwIcon, TagsIcon } from "./icons";
import { PANEL_ID } from "./PricePanel";
import type { PillState } from "./pill";
import { pillAriaLabel } from "./pill";

// The collapsed button. Its round "lead" is a stack of one circle per state
// that cross-fade (the button's data-s picks the visible one), followed by a
// label whose width follows the state: "Prices", "62%", "$7.43", ...
const RING_RADIUS = 13;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

type TriggerPillProps = {
  state: PillState;
  open: boolean;
  // 0..1
  progress: number;
  // the cheapest store, shown once everything is loaded
  best?: { code: string; usd: string };
  onClick: () => void;
};

export const TriggerPill = ({
  state,
  open,
  progress,
  best,
  onClick,
}: TriggerPillProps) => {
  const label = {
    idle: "Prices",
    loading: `${Math.round(progress * 100)}%`,
    done: best?.usd ?? "Prices",
    owned: "Owned",
    error: "Retry",
  }[state];

  return (
    <button
      type="button"
      class="group/pill kp-pill"
      data-s={state}
      aria-expanded={open}
      aria-controls={PANEL_ID}
      aria-label={pillAriaLabel(state, state === "loading" ? label : best?.usd)}
      onClick={onClick}
    >
      <span class="relative size-8 flex-none rounded-full">
        <span class="kp-lead kp-lead-idle">
          <TagsIcon class="size-4" />
        </span>
        <span class="kp-lead kp-lead-loading">
          <svg
            viewBox="0 0 32 32"
            class="size-full -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="16"
              cy="16"
              r={RING_RADIUS}
              fill="none"
              stroke-width="3"
              class="kp-ring-track"
            />
            <circle
              cx="16"
              cy="16"
              r={RING_RADIUS}
              fill="none"
              stroke-width="3"
              stroke-linecap="round"
              stroke-dasharray={RING_LENGTH}
              stroke-dashoffset={RING_LENGTH * (1 - progress)}
              class="kp-ring-bar"
            />
          </svg>
        </span>
        <span class="kp-lead kp-lead-done">{best?.code}</span>
        <span class="kp-lead kp-lead-owned">
          <CheckIcon class="size-4" />
        </span>
        <span class="kp-lead kp-lead-error">
          <RotateCwIcon class="size-4" />
        </span>
      </span>
      <span
        class={`relative tabular-nums ${state === "error" ? "text-kp-red-text" : ""}`}
      >
        {label}
      </span>
    </button>
  );
};
