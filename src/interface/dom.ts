/** The few helpers that every piece of paper on screen is made with. */

type Child = Node | string | null | false | undefined;

/** Makes an element with classes and children. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', ...children: Child[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  for (const child of children) if (child) element.append(child);
  return element;
}

/** Writes text only if it changed, so that calling it on every frame costs nothing. */
export function setText(element: Element, text: string): void {
  if (element.textContent !== text) element.textContent = text;
}

/** Switches a class, an attribute or `hidden` only if it changed. */
export function setClass(element: Element, name: string, on: boolean): void {
  if (element.classList.contains(name) !== on) element.classList.toggle(name, on);
}

export function setAttribute(element: Element, name: string, value: string | null): void {
  if (element.getAttribute(name) === value) return;
  if (value === null) element.removeAttribute(name);
  else element.setAttribute(name, value);
}

export function setStyle(element: HTMLElement, name: `--${string}`, value: string): void {
  if (element.style.getPropertyValue(name) !== value) element.style.setProperty(name, value);
}

export function show(element: HTMLElement, shown: boolean): void {
  if (element.hidden === shown) element.hidden = !shown;
}

/**
 * A button that gives the keyboard back to the game after a click with the mouse. Reached with
 * the Tab key it keeps the focus, so that it can be pressed again.
 */
export function press(className: string, act: () => void, ...children: Child[]): HTMLButtonElement {
  const button = h('button', className, ...children);
  button.type = 'button';
  button.addEventListener('click', (event) => {
    if (event.detail > 0) button.blur();
    act();
  });
  return button;
}

/** Restarts a CSS animation that runs once. */
export function replay(element: HTMLElement, className: string): void {
  element.classList.remove(className);
  void element.offsetWidth;
  element.classList.add(className);
}
