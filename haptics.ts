// Native-feeling haptic tap.
// iOS Safari 18+ fires the Taptic Engine when a <input type="checkbox" switch> is toggled,
// so we keep a hidden one and click its label. Android uses the Vibration API.
let label: HTMLLabelElement | null = null;

function ensureSwitch() {
  if (label || typeof document === 'undefined') return label;
  label = document.createElement('label');
  label.setAttribute('aria-hidden', 'true');
  label.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;left:-9999px';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.setAttribute('switch', '');
  input.tabIndex = -1;
  label.appendChild(input);
  document.body.appendChild(label);
  return label;
}

export function haptic() {
  try {
    if ('vibrate' in navigator && /android/i.test(navigator.userAgent)) {
      navigator.vibrate(8);
      return;
    }
    ensureSwitch()?.click();
  } catch {
    /* no haptics available */
  }
}
