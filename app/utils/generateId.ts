export function generateId(seed?: string): string {
  const part = seed ?? `${Date.now()}-${Math.random()}`;
  return (
    part.toString().replace(/[^a-z0-9]/gi, "") +
    Math.random().toString(36).slice(2, 11)
  );
}
