import { afterEach, expect, it } from 'vitest';

import './gamesNavigation.ts';

afterEach(() => {
  document.body.replaceChildren();
});

it('lists each game and marks the current page in a nested Pages deployment', () => {
  const navigation = document.createElement('games-navigation');
  navigation.setAttribute('current', 'garden');
  navigation.setAttribute('base', '../');
  document.body.append(navigation);

  const links = Array.from(navigation.shadowRoot?.querySelectorAll('a') ?? []);
  expect(links.map((link) => link.getAttribute('href'))).toEqual([
    '../',
    '../garden/',
    '../hello-world/',
    '../blood-leaf/',
  ]);
  expect(links.map((link) => link.getAttribute('aria-current'))).toEqual([
    null,
    'page',
    null,
    null,
  ]);
  expect(navigation.shadowRoot?.querySelector('nav')?.getAttribute('aria-label')).toBe('بازی‌ها');
  expect(navigation.shadowRoot?.querySelectorAll('[data-demo="true"]')).toHaveLength(2);
});
