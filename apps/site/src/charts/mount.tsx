import { createRoot } from 'react-dom/client';
import css from './charts.css?inline';
import { LiveCharts } from './LiveCharts';

const sheet = (text: string) => {
  const s = new CSSStyleSheet();
  s.replaceSync(text);
  return s;
};

/**
 * Draws the charts in a shadow root on `host`. Constructed stylesheets, because
 * the page's Content-Security-Policy refuses <style> elements it has no hash for.
 */
export function mount(host: HTMLElement) {
  const root = host.attachShadow({ mode: 'open' });
  root.adoptedStyleSheets = [sheet(css)];
  // Browsers ignore @property inside a shadow root, and Tailwind's shadows need theirs.
  const properties = css.match(/@property[^{]+\{[^}]*\}/g) ?? [];
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet(properties.join('\n'))];
  const el = document.createElement('div');
  root.append(el);
  createRoot(el).render(<LiveCharts />);
}
