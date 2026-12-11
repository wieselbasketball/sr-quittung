import { useEffect, useState } from 'react';

/**
 * Minimales Hash-Routing: #spiele, #quittung/4711, #q/SRQ-4711, #bearbeiten/SRQ-4711, #quittungen, #gebuehren, #teams, #zugaenge.
 * Hash statt Pfad, damit die App ohne Server-Rewrite-Regeln von jedem statischen Host läuft.
 */
export type Route =
  | { name: 'spiele' }
  | { name: 'formular'; gameId: string }
  | { name: 'quittung'; nr: string }
  | { name: 'bearbeiten'; nr: string }
  | { name: 'quittungen' }
  | { name: 'gebuehren' }
  | { name: 'teams' }
  | { name: 'zugaenge' };

export function parseHash(hash: string): Route {
  const [head, arg] = hash.replace(/^#\/?/, '').split('/');
  switch (head) {
    case 'quittung': return arg ? { name: 'formular', gameId: decodeURIComponent(arg) } : { name: 'spiele' };
    case 'bearbeiten': return arg ? { name: 'bearbeiten', nr: decodeURIComponent(arg) } : { name: 'quittungen' };
    case 'q': return arg ? { name: 'quittung', nr: decodeURIComponent(arg) } : { name: 'quittungen' };
    case 'quittungen': return { name: 'quittungen' };
    case 'gebuehren': return { name: 'gebuehren' };
    case 'teams': return { name: 'teams' };
    case 'zugaenge': return { name: 'zugaenge' };
    default: return { name: 'spiele' };
  }
}

export function href(r: Route): string {
  switch (r.name) {
    case 'formular': return `#quittung/${encodeURIComponent(r.gameId)}`;
    case 'quittung': return `#q/${encodeURIComponent(r.nr)}`;
    case 'bearbeiten': return `#bearbeiten/${encodeURIComponent(r.nr)}`;
    default: return `#${r.name}`;
  }
}

export const go = (r: Route) => { window.location.hash = href(r); };

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const on = () => { setRoute(parseHash(window.location.hash)); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
