import { gamesNavigationCopy } from '../content/fa/gamesNavigation.js';

const games = [
  {
    id: 'mahalle',
    href: '',
    icon: '🏘️',
    label: gamesNavigationCopy.games.mahalle,
    direction: 'rtl',
  },
  {
    id: 'garden',
    href: 'garden/',
    icon: '🌿',
    label: gamesNavigationCopy.games.garden,
    direction: 'rtl',
  },
  {
    id: 'hello-world',
    href: 'hello-world/',
    icon: '⛲',
    label: gamesNavigationCopy.games.helloWorld,
    direction: 'ltr',
    demo: true,
  },
  {
    id: 'blood-leaf',
    href: 'blood-leaf/',
    icon: '🍃',
    label: gamesNavigationCopy.games.bloodLeaf,
    direction: 'rtl',
    demo: true,
  },
] as const;

const style = `
  :host {
    position: fixed;
    inset: 0 0 auto;
    z-index: 1000;
    display: block;
    height: var(--games-navigation-height, 72px);
    font-family: Vazirmatn, Tahoma, system-ui, sans-serif;
    box-sizing: border-box;
  }

  nav {
    display: grid;
    grid-template-columns: repeat(4, minmax(64px, max-content));
    justify-content: center;
    align-items: center;
    gap: 8px;
    width: 100%;
    height: 100%;
    padding: 4px 12px;
    box-sizing: border-box;
    background: rgb(255 250 240 / 96%);
    border-bottom: 1px solid #d7ccb4;
    box-shadow: 0 3px 12px rgb(35 48 61 / 12%);
    direction: rtl;
  }

  a {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-width: 64px;
    min-height: 64px;
    padding: 8px 14px;
    border: 2px solid #d9cfb9;
    border-radius: 16px;
    color: #354b3d;
    background: #fffdf7;
    font-size: 15px;
    font-weight: 700;
    line-height: 1.2;
    text-align: center;
    text-decoration: none;
    box-sizing: border-box;
  }

  a[aria-current='page'] {
    border-color: #3b7654;
    color: #fffdf7;
    background: #3b7654;
  }

  a:focus-visible {
    outline: 3px solid #b75521;
    outline-offset: 2px;
  }

  .icon {
    flex: 0 0 auto;
    font-size: 21px;
    line-height: 1;
  }

  .label {
    overflow-wrap: anywhere;
  }

  .demo-label {
    display: block;
    margin-block-start: 2px;
    font-size: 10px;
    font-weight: 500;
  }

  @media (max-width: 520px) {
    nav {
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 4px;
      padding-inline: 4px;
    }

    a {
      flex-direction: column;
      gap: 2px;
      min-width: 0;
      padding: 4px 2px;
      font-size: 12px;
    }

    .icon {
      font-size: 19px;
    }

    .demo-label {
      margin-block-start: 0;
      font-size: 9px;
    }
  }
`;

class GamesNavigation extends HTMLElement {
  static observedAttributes = ['current', 'base'];

  connectedCallback() {
    this.render();
  }

  attributeChangedCallback() {
    if (this.isConnected) this.render();
  }

  private render() {
    const root = this.shadowRoot ?? this.attachShadow({ mode: 'open' });
    const current = this.getAttribute('current') ?? '';
    const base = this.getAttribute('base') === '../' ? '../' : './';
    const links = games
      .map((game) => {
        const active = game.id === current ? ' aria-current="page"' : '';
        const demoLabel =
          'demo' in game && game.demo
            ? `<span class="demo-label" data-demo="true">${gamesNavigationCopy.technicalDemo}</span>`
            : '';
        return `<a data-testid="game-nav-${game.id}" href="${base}${game.href}" dir="${game.direction}"${active}>
          <span class="icon" aria-hidden="true">${game.icon}</span>
          <span class="label">${game.label}${demoLabel}</span>
        </a>`;
      })
      .join('');

    root.innerHTML = `<style>${style}</style><nav aria-label="${gamesNavigationCopy.navigationLabel}">${links}</nav>`;
  }
}

if (!customElements.get('games-navigation')) {
  customElements.define('games-navigation', GamesNavigation);
}
