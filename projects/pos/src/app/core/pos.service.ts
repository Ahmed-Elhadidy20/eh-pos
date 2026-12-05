import { Injectable, computed, signal } from '@angular/core';
import { CloudSync } from '@shared/cloud';
import { load } from '@shared/format';
import { CASHIERS, TAX_RATE, seed } from './pos.seed';
export { CASHIERS, TAX_RATE };

export interface Item { id: number; name: string; category: string; price: number; stock: number; emoji: string; }
export interface CartLine { itemId: number; qty: number; }
export interface SaleLine { name: string; price: number; qty: number; }
export interface Sale {
  id: number; date: string; lines: SaleLine[]; subtotal: number; discount: number; tax: number; total: number;
  method: 'cash' | 'card'; paid: number; cashier: string;
}

const KEY = 'demo-pos-v1';

@Injectable({ providedIn: 'root' })
export class PosService {
  private readonly init = load(KEY, seed());
  readonly items = signal<Item[]>(this.init.items);
  readonly sales = signal<Sale[]>(this.init.sales);
  readonly cart = signal<CartLine[]>([]);
  readonly discountPct = signal(0);
  readonly cashier = signal(CASHIERS[0]);

  constructor() {
    new CloudSync('pos', KEY, { items: this.items, sales: this.sales }, { sales: (a: any, b: any) => b.date.localeCompare(a.date) });
  }

  readonly cartDetailed = computed(() =>
    this.cart().map((l) => ({ ...l, item: this.items().find((i) => i.id === l.itemId)! })).filter((l) => l.item));
  readonly subtotal = computed(() => this.cartDetailed().reduce((s, l) => s + l.item.price * l.qty, 0));
  readonly discount = computed(() => Math.round(this.subtotal() * this.discountPct()) / 100);
  readonly tax = computed(() => Math.round((this.subtotal() - this.discount()) * TAX_RATE * 100) / 100);
  readonly total = computed(() => this.subtotal() - this.discount() + this.tax());
  readonly count = computed(() => this.cart().reduce((s, l) => s + l.qty, 0));

  add(item: Item) {
    const inCart = this.cart().find((l) => l.itemId === item.id)?.qty ?? 0;
    if (inCart >= item.stock) return false; // not enough stock
    this.cart.update((c) => (c.some((l) => l.itemId === item.id)
      ? c.map((l) => (l.itemId === item.id ? { ...l, qty: l.qty + 1 } : l))
      : [...c, { itemId: item.id, qty: 1 }]));
    return true;
  }
  setQty(itemId: number, qty: number) {
    const item = this.items().find((i) => i.id === itemId);
    if (!item) return;
    qty = Math.min(qty, item.stock);
    this.cart.update((c) => (qty <= 0 ? c.filter((l) => l.itemId !== itemId) : c.map((l) => (l.itemId === itemId ? { ...l, qty } : l))));
  }
  clear() { this.cart.set([]); this.discountPct.set(0); }

  /** Completes the sale: records it and deducts stock. */
  checkout(method: 'cash' | 'card', paid: number): Sale {
    const sale: Sale = {
      id: Math.max(5000, ...this.sales().map((s) => s.id)) + 1,
      date: new Date().toISOString(),
      lines: this.cartDetailed().map((l) => ({ name: l.item.name, price: l.item.price, qty: l.qty })),
      subtotal: this.subtotal(), discount: this.discount(), tax: this.tax(), total: this.total(),
      method, paid, cashier: this.cashier(),
    };
    this.items.update((list) => list.map((i) => {
      const l = this.cart().find((x) => x.itemId === i.id);
      return l ? { ...i, stock: i.stock - l.qty } : i;
    }));
    this.sales.update((s) => [sale, ...s]);
    this.clear();
    return sale;
  }

  restock(id: number, amount: number) { this.items.update((l) => l.map((i) => (i.id === id ? { ...i, stock: i.stock + amount } : i))); }
  saveItem(it: Omit<Item, 'id'> & { id?: number }) {
    if (it.id) this.items.update((l) => l.map((x) => (x.id === it.id ? { ...x, ...it } as Item : x)));
    else this.items.update((l) => [...l, { ...it, id: Math.max(0, ...l.map((x) => x.id)) + 1 } as Item]);
  }
  reset() { const s = seed(); this.items.set(s.items); this.sales.set(s.sales); this.clear(); }
}
