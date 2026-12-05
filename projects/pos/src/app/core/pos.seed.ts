import { daysFromNow, seeded } from '@shared/format';
import type { Item, Sale, SaleLine } from './pos.service';

export const TAX_RATE = 0.14;
export const CASHIERS = ['أحمد', 'منى', 'يوسف'];

/** Sample data. Everything is fake. Used by the offline fallback and by scripts/seed.ts. */
export function seed() {
  const items: Item[] = [
    ['شاي ليبتون 100 كيس', 'مشروبات', 62, 80, '🍵'], ['قهوة تركي 200 جم', 'مشروبات', 95, 60, '☕'],
    ['عصير برتقال 1 لتر', 'مشروبات', 38, 70, '🧃'], ['مياه معدنية 1.5 لتر', 'مشروبات', 9, 200, '💧'],
    ['لبن كامل الدسم 1 لتر', 'ألبان', 34, 90, '🥛'], ['جبنة رومي 250 جم', 'ألبان', 85, 40, '🧀'],
    ['زبادي طبيعي', 'ألبان', 12, 120, '🥣'], ['بيض 30 بيضة', 'ألبان', 140, 30, '🥚'],
    ['أرز مصري 1 كجم', 'بقالة', 32, 100, '🍚'], ['مكرونة 400 جم', 'بقالة', 14, 150, '🍝'],
    ['زيت عباد الشمس 1 لتر', 'بقالة', 78, 55, '🛢️'], ['سكر 1 كجم', 'بقالة', 29, 120, '🧂'],
    ['شيبسي كبير', 'سناكس', 15, 140, '🥔'], ['بسكويت شوكولاتة', 'سناكس', 10, 160, '🍪'],
    ['شوكولاتة لوح', 'سناكس', 22, 90, '🍫'], ['مكسرات مشكلة 250 جم', 'سناكس', 110, 35, '🥜'],
    ['صابون سائل', 'منظفات', 45, 60, '🧴'], ['مسحوق غسيل 1 كجم', 'منظفات', 68, 45, '🧺'],
    ['مناديل ورقية', 'منظفات', 18, 100, '🧻'], ['كيس قمامة', 'منظفات', 25, 70, '🗑️'],
  ].map(([name, category, price, stock, emoji], i) => ({ id: i + 1, name, category, price, stock, emoji } as Item));

  const r = seeded(21);
  const sales: Sale[] = [];
  for (let i = 0; i < 120; i++) {
    const d = daysFromNow(-Math.floor(r() * r() * 30), 9 + Math.floor(r() * 12), Math.floor(r() * 60));
    const lines: SaleLine[] = Array.from({ length: 1 + Math.floor(r() * 4) }, () => {
      const it = items[Math.floor(r() * items.length)];
      return { name: it.name, price: it.price, qty: 1 + Math.floor(r() * 3) };
    });
    const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
    const discount = r() < 0.15 ? Math.round(subtotal * 0.05) : 0;
    const tax = Math.round((subtotal - discount) * TAX_RATE * 100) / 100;
    const total = subtotal - discount + tax;
    sales.push({ id: 0, date: d.toISOString(), lines, subtotal, discount, tax, total, method: r() < 0.6 ? 'cash' : 'card', paid: total, cashier: CASHIERS[Math.floor(r() * 3)] });
  }
  sales.sort((a, b) => b.date.localeCompare(a.date));
  sales.forEach((s, i) => (s.id = 5000 + sales.length - i));
  return { items, sales };
}
