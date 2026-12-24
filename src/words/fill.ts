/** Puts values into the {gaps} of a text. A gap without a value is a mistake, so it throws. */
export function fill(text: string, values: Readonly<Record<string, string | number>>): string {
  return text.replace(/\{(\w+)\}/g, (gap, name: string) => {
    const value = values[name];
    if (value === undefined) throw new Error(`"${text}" needs a value for ${gap}`);
    return String(value);
  });
}
