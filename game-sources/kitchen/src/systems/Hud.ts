import type { IconRenderer } from '../assets/IconRenderer';
import { RECIPES, type RecipeId } from '../game/Items';
import { MAX_TICKETS, type Order, type Stats } from '../game/Orders';

type Proc = 'knife' | 'pan' | 'pot' | 'ready';
type Food = { icon: string; label: string; count?: number };
type Preparation = { foods: Food[]; processes: Proc[] };
const lettuce = { icon: 'raw:lettuce', label: 'Lettuce' };
const tomato = { icon: 'raw:tomato', label: 'Tomato' };
const patty = { icon: 'raw:patty', label: 'Patty' };
const bun = { icon: 'raw:bun', label: 'Bun' };
const TICKET_PREP: Record<RecipeId, Preparation[]> = {
  bigBurger: [
    { foods: [lettuce, tomato], processes: ['knife'] },
    { foods: [patty], processes: ['pan'] },
    { foods: [bun], processes: ['ready'] },
  ],
  soup: [{ foods: [{ ...tomato, count: 3 }], processes: ['knife', 'pot'] }],
  noodles: [{ foods: [{ icon: 'raw:noodles', label: 'Noodles', count: 1 }], processes: ['pot'] }],
  salad: [{ foods: [lettuce, tomato], processes: ['knife'] }],
  lonelyBurger: [
    { foods: [patty], processes: ['pan'] },
    { foods: [bun], processes: ['ready'] },
  ],
};
const PROC_LABEL: Record<Proc, string> = { knife: 'Chop', pan: 'Fry', pot: 'Boil', ready: 'Add as is' };
const process = (kind: Proc) => `<span class="process process-${kind}">${PROC_LABEL[kind]}</span>`;

type TicketEl = { root: HTMLElement; deadline: HTMLElement; order: Order };

export type ScreenName = 'title' | 'countdown' | 'playing' | 'paused' | 'results';

export class Hud {
  private readonly hud = el('#hud');
  private readonly tickets = el('#tickets');
  private readonly botTickets = el('#bot-tickets');
  private readonly playerCoins = el('#player-coins');
  private readonly botCoins = el('#bot-coins');
  private readonly timer = el('#timer-value');
  private readonly clockFill = document.querySelector<SVGCircleElement>('#clock-fill')!;
  private readonly clockFace = document.querySelector<HTMLElement>('.clock-face')!;
  private readonly banner = el('#banner');
  private readonly floaters = el('#floaters');
  private readonly workHint = el('#work-hint');
  private readonly nameTags = el('#name-tags');
  private readonly screens = {
    title: el('#title-screen'),
    countdown: el('#countdown'),
    paused: el('#pause-screen'),
    results: el('#results-screen'),
  };
  private readonly ticketEls = new Map<number, TicketEl>();
  private readonly botTicketIds: number[] = [];
  private bannerTimer = 0;
  private lastCoins = [0, 0];
  private icons: IconRenderer | null = null;

  private readonly orderSlots: HTMLElement[] = Array.from({ length: MAX_TICKETS }, (_, index) => {
    const slot = document.createElement('div');
    slot.className = 'order-slot';
    slot.dataset.slot = String(index + 1);
    slot.setAttribute('role', 'listitem');
    slot.setAttribute('aria-label', `Order position ${index + 1}`);
    slot.setAttribute('aria-hidden', 'true');
    return slot;
  });

  constructor() {
    this.tickets.replaceChildren(...this.orderSlots);
  }

  setIcons(icons: IconRenderer): void {
    this.icons = icons;
  }

  showScreen(name: ScreenName): void {
    if (name !== 'playing') this.setWorkHint('');
    if (name !== 'paused') (el('#kitchen-controls') as HTMLDetailsElement).open = false;
    document.body.classList.toggle('in-service', name !== 'title');
    this.screens.title.classList.toggle('hidden', name !== 'title');
    this.screens.countdown.classList.toggle('hidden', name !== 'countdown');
    this.screens.paused.classList.toggle('hidden', name !== 'paused');
    this.screens.results.classList.toggle('hidden', name !== 'results');
    this.hud.classList.toggle('hidden', name === 'title');
    this.nameTags.classList.toggle('hidden', name === 'title');
    document.querySelector('#touch-controls')?.classList.toggle('active', name === 'playing');
    if (name !== 'playing') this.hideBanner();
  }

  setLoadProgress(fraction: number): void {
    el('#load-fill').style.width = `${Math.round(fraction * 100)}%`;
  }

  setReady(playerImg: string, botImg: string): void {
    (el('#title-player-img') as HTMLImageElement).src = playerImg;
    (el('#title-bot-img') as HTMLImageElement).src = botImg;
    const play = el('#play-button') as HTMLButtonElement;
    play.disabled = false;
    play.textContent = 'Start cooking';
    el('#load-bar').classList.add('hidden');
  }

  setLoadError(message: string): void {
    const play = el('#play-button') as HTMLButtonElement;
    play.textContent = message;
  }

  countdown(text: string): void {
    const value = el('#countdown-value');
    value.textContent = text;
    value.style.animation = 'none';
    void value.offsetWidth;
    value.style.animation = '';
  }

  reset(): void {
    for (const slot of this.orderSlots) {
      slot.replaceChildren();
      delete slot.dataset.orderId;
      slot.setAttribute('aria-hidden', 'true');
    }
    this.tickets.replaceChildren(...this.orderSlots);
    this.botTickets.replaceChildren();
    this.ticketEls.clear();
    this.botTicketIds.length = 0;
    this.lastCoins = [0, 0];
    this.setCoins(0, 0, false);
  }

  update(orders: Order[], botOrders: Order[], player: Stats, bot: Stats, timeLeft: number, total: number, delta: number): void {
    this.syncTickets(orders);
    this.syncBotTickets(botOrders);
    this.setCoins(player.coins, bot.coins, true);

    const secs = Math.max(0, Math.ceil(timeLeft));
    this.timer.textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    this.clockFill.style.strokeDashoffset = String(169.6 * (1 - timeLeft / total));
    this.clockFace.classList.toggle('hurry', timeLeft <= 15 && timeLeft > 0);

    if (this.bannerTimer > 0) {
      this.bannerTimer -= delta;
      if (this.bannerTimer <= 0) this.hideBanner();
    }
  }

  showBanner(text: string, seconds = 1.6): void {
    this.banner.textContent = text;
    this.banner.classList.remove('hidden');
    this.banner.style.animation = 'none';
    void this.banner.offsetWidth;
    this.banner.style.animation = '';
    this.bannerTimer = seconds;
  }

  hideBanner(): void {
    this.banner.classList.add('hidden');
    this.bannerTimer = 0;
  }

  floatText(x: number, y: number, text: string, kind: 'coin' | 'bad' | 'info' = 'coin'): void {
    const f = document.createElement('div');
    f.className = `floater ${kind === 'coin' ? '' : kind}`;
    f.textContent = text;
    f.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    this.floaters.append(f);
    window.setTimeout(() => f.remove(), 1300);
  }

  markServed(orderId: number): void {
    const t = this.ticketEls.get(orderId);
    if (t) t.root.classList.add('served');
  }

  createNameTag(name: string, rival: boolean): HTMLElement {
    const tag = document.createElement('div');
    tag.className = `name-tag${rival ? ' rival' : ''}`;
    tag.textContent = name;
    this.nameTags.append(tag);
    return tag;
  }

  showResults(player: Stats, bot: Stats, playerImg: string, botImg: string): 'win' | 'lose' | 'draw' {
    const outcome = player.coins > bot.coins ? 'win' : player.coins < bot.coins ? 'lose' : 'draw';
    const title = el('#results-title');
    title.className = `bubble-title ${outcome === 'win' ? 'victory' : 'defeat'}`;
    title.innerHTML = `<span>${outcome === 'win' ? 'Victory' : outcome === 'lose' ? 'Defeat' : 'Draw'}</span>`;
    el('#results-sub').textContent =
      outcome === 'win' ? 'Chef’s kiss! Run it back?' : outcome === 'lose' ? 'Rematch? The kitchen is still hot.' : 'Too close to call. Tiebreaker?';
    el('#result-player').outerHTML = resultCard('result-player', 'Me', player, playerImg, outcome === 'win');
    el('#result-bot').outerHTML = resultCard('result-bot', 'Master Chef', bot, botImg, outcome === 'lose');
    return outcome;
  }

  setMuteLabel(muted: boolean): void {
    el('#mute-button').textContent = `Sound: ${muted ? 'Off' : 'On'}`;
  }

  setWorkHint(text: string): void {
    if (this.workHint.textContent !== text) this.workHint.textContent = text;
    this.workHint.classList.toggle('hidden', !text);
  }

  private setCoins(player: number, bot: number, animate: boolean): void {
    this.playerCoins.querySelector('.coin-value')!.textContent = String(player);
    this.botCoins.querySelector('.coin-value')!.textContent = String(bot);
    if (animate) {
      if (player !== this.lastCoins[0]) bump(this.playerCoins, player > this.lastCoins[0] ? 'pop' : 'shake');
      if (bot !== this.lastCoins[1]) bump(this.botCoins, bot > this.lastCoins[1] ? 'pop' : 'shake');
    }
    this.lastCoins = [player, bot];
  }

  private syncTickets(orders: Order[]): void {
    const live = new Set(orders.map((o) => o.id));
    for (const [id, t] of this.ticketEls) {
      if (live.has(id) || t.root.classList.contains('leaving')) continue;
      t.root.classList.add('leaving');
      const slot = t.root.parentElement;
      if (slot) {
        delete slot.dataset.orderId;
        slot.setAttribute('aria-hidden', 'true');
      }
      this.ticketEls.delete(id);
      window.setTimeout(() => t.root.remove(), 220);
    }
    const dueFirst = orders.reduce<Order | null>((first, order) => !first || order.timeLeft < first.timeLeft ? order : first, null);
    for (const order of orders) {
      let t = this.ticketEls.get(order.id);
      if (!t) {
        const slot = this.orderSlots.find(slot => !slot.dataset.orderId);
        if (!slot) continue;
        t = this.createTicket(order);
        this.ticketEls.set(order.id, t);
        slot.dataset.orderId = String(order.id);
        slot.setAttribute('aria-hidden', 'false');
        slot.replaceChildren(t.root);
      }
      const seconds = Math.max(0, Math.ceil(order.timeLeft));
      if (t.deadline.textContent !== `${seconds}s`) {
        t.deadline.textContent = `${seconds}s`;
        t.deadline.setAttribute('aria-label', `${seconds} seconds remaining`);
      }
      t.root.classList.toggle('urgent', order.timeLeft <= 10);
      t.root.classList.toggle('due-first', order.id === dueFirst?.id);
    }
  }

  private syncBotTickets(orders: Order[]): void {
    const ids = orders.map((o) => o.id);
    if (ids.length === this.botTicketIds.length && ids.every((id, i) => id === this.botTicketIds[i])) return;
    this.botTicketIds.splice(0, this.botTicketIds.length, ...ids);
    this.botTickets.replaceChildren(
      ...orders.map((o) => {
        const d = document.createElement('div');
        d.className = 'mini-ticket';
        d.innerHTML = `<img alt="${o.recipe.name}" src="${this.icons?.url(`dish:${o.recipe.id}`) ?? ''}">`;
        return d;
      }),
    );
  }

  private createTicket(order: Order): TicketEl {
    const root = document.createElement('article');
    root.className = 'ticket';
    const preparation = TICKET_PREP[order.recipe.id];
    const ready = preparation.find(row => row.processes.includes('ready'));
    const parts = preparation.filter(row => !row.processes.includes('ready')).map((row) => {
      const foods = row.foods.map((food) => `<span class="ticket-food" title="${food.label}${food.count && food.count > 1 ? ` ×${food.count}` : ''}"><img alt="${food.label}" src="${this.icons?.url(food.icon) ?? ''}">${food.count && food.count > 1 ? `<b class="food-count">×${food.count}</b>` : ''}</span>`).join('');
      const readyFood = ready && row.processes.includes('pan') ? `<span class="ready-food"><img alt="Bun" title="Bun: add as is" src="${this.icons?.url('raw:bun') ?? ''}"><span class="process">Add as is</span></span>` : '';
      return `<div class="preparation-row"><span class="ticket-foods">${foods}</span><span class="processes">${row.processes.map(process).join('<span class="prep-link">then</span>')}</span>${readyFood}</div>`;
    }).join('');
    const finish = order.recipe.id === 'bigBurger' || order.recipe.id === 'lonelyBurger' ? 'Assemble, then serve.' : 'Plate, then serve.';
    root.dataset.orderId = String(order.id);
    root.innerHTML = `
      <div class="ticket-heading"><img class="ticket-dish" alt="" src="${this.icons?.url(`dish:${order.recipe.id}`) ?? ''}"><span class="ticket-name">${RECIPES[order.recipe.id].name}</span><span class="ticket-deadline" aria-label="${Math.ceil(order.timeLeft)} seconds remaining">${Math.ceil(order.timeLeft)}s</span></div>
      <div class="ticket-preparation">${parts}</div>
      <div class="ticket-finish"><span>${finish}</span><span class="ticket-priority">Due first</span></div>`;

    return { root, deadline: root.querySelector('.ticket-deadline')!, order };
  }
}

function resultCard(id: string, who: string, s: Stats, img: string, winner: boolean): string {
  const crown = winner
    ? `<svg class="crown" viewBox="0 0 64 40"><path d="M4 36 8 8l14 14L32 2l10 20L56 8l4 28z" fill="#ffc93c" stroke="#2c2c46" stroke-width="4" stroke-linejoin="round"/></svg>`
    : '';
  return `<div class="result-card${winner ? ' winner' : ''}" id="${id}">
    ${crown}
    <img alt="" src="${img}">
    <strong class="who">${who}</strong>
    <div class="total"><span class="coin-icon"></span>${s.coins}</div>
    <dl>
      <dt>Dishes</dt><dd>${s.dishes}</dd>
      <dt>Tips</dt><dd>${s.tips}</dd>
      <dt>Expired</dt><dd>${s.expired}</dd>
      <dt>Best streak</dt><dd>${s.bestStreak}</dd>
    </dl>
  </div>`;
}

function bump(node: HTMLElement, cls: 'pop' | 'shake'): void {
  node.classList.remove('pop', 'shake');
  void node.offsetWidth;
  node.classList.add(cls);
}

function el(selector: string): HTMLElement {
  const node = document.querySelector<HTMLElement>(selector);
  if (!node) throw new Error(`Missing element ${selector}`);
  return node;
}
