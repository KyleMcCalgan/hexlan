export function element(id: string): HTMLElement {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id}`);
  return found;
}

/** Adds a button. With `pressed` given it is an on/off toggle and the handler receives the new state. */
export function button(parent: HTMLElement, label: string, onClick: (on: boolean) => void, pressed?: boolean): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  let on = pressed ?? false;
  if (pressed !== undefined) b.setAttribute('aria-pressed', String(on));
  b.addEventListener('click', () => {
    if (pressed !== undefined) {
      on = !on;
      b.setAttribute('aria-pressed', String(on));
    }
    onClick(on);
  });
  parent.append(b);
  return b;
}
