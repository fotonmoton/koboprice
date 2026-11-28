// @vitest-environment happy-dom
import { render } from "preact";
import { useRef } from "preact/hooks";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useDismiss } from "./useDismiss";

const host = document.createElement("div");
document.body.appendChild(host);

const Probe = ({
  open,
  onClose,
  onEscape,
}: {
  open: boolean;
  onClose: () => void;
  onEscape?: () => void;
}) => {
  const area = useRef<HTMLDivElement>(null);
  useDismiss(open, onClose, area, onEscape);
  return <div ref={area} id="inside" />;
};

const show = (props: Parameters<typeof Probe>[0]) =>
  act(() => {
    render(<Probe {...props} />, host);
  });

const press = (key: string) =>
  act(() => {
    dispatchEvent(new KeyboardEvent("keydown", { key }));
  });

afterEach(() => {
  render(null, host);
});

describe("useDismiss", () => {
  it("closes on Esc", async () => {
    const onClose = vi.fn();
    await show({ open: true, onClose });

    await press("Escape");
    await press("a");

    expect(onClose).toHaveBeenCalledOnce();
  });

  it("does something else on Esc when told to, and still closes on a click outside", async () => {
    const onClose = vi.fn();
    const onEscape = vi.fn();
    await show({ open: true, onClose, onEscape });

    await press("Escape");
    expect(onEscape).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();

    await act(() => {
      document.body.dispatchEvent(
        new Event("pointerdown", { bubbles: true, composed: true }),
      );
    });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("does nothing while closed", async () => {
    const onClose = vi.fn();
    await show({ open: false, onClose });

    await press("Escape");

    expect(onClose).not.toHaveBeenCalled();
  });
});
