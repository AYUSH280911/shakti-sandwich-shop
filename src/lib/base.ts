/** Where the site lives: "/" on its own address, "/shakti-sandwich-shop/" on GitHub Pages. */
export const BASE = import.meta.env.BASE_URL;

/** Menu photos are saved as /src/assets/...; this points them at wherever the site lives. */
export function withBase(path: string): string {
  return path.startsWith('/src/') ? BASE + path.slice(1) : path;
}
