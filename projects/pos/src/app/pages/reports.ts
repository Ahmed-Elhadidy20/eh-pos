import { Component, computed, inject } from '@angular/core';
import { BarChart, Donut } from '@shared/charts';
import { dayKey, egp, num } from '@shared/format';
import { PosService } from '../core/pos.service';

@Component({
  selector: 'app-reports',
  imports: [BarChart, Donut],
  template: `
    <div class="grid g-4">
      @for (k of kpis(); track k.label) {
        <div class="card stat"><div class="icon">{{ k.icon }}</div><div><div class="label">{{ k.label }}</div><div class="value">{{ k.value }}</div></div></div>
      }
    </div>
    <div class="grid g-21">
      <div class="card"><h3>مبيعات آخر ٧ أيام</h3><app-bar-chart [labels]="labels()" [values]="values()" /></div>
      <div class="card"><h3>طرق الدفع</h3><app-donut [labels]="['نقدًا', 'بطاقة']" [values]="methods()" /></div>
    </div>
    <div class="grid g-2">
      <div class="card">
        <h3>الأكثر مبيعًا</h3>
        <table><tbody>
          @for (t of top(); track t[0]) { <tr><td>{{ t[0] }}</td><td class="bold">{{ n(t[1]) }} قطعة</td></tr> }
        </tbody></table>
      </div>
      <div class="card">
        <h3>أداء الكاشير</h3>
        <table><tbody>
          @for (c of cashiers(); track c[0]) { <tr><td>{{ c[0] }}</td><td>{{ n(c[1].count) }} فاتورة</td><td class="bold">{{ egp(c[1].total) }}</td></tr> }
        </tbody></table>
      </div>
    </div>
  `,
})
export class Reports {
  private readonly pos = inject(PosService);
  protected readonly egp = egp;
  protected readonly n = num;

  private readonly days = computed(() => Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; }));
  protected readonly labels = computed(() => this.days().map((d) => new Intl.DateTimeFormat('ar-EG', { weekday: 'short' }).format(d)));
  protected readonly values = computed(() => this.days().map((d) => {
    const k = dayKey(d);
    return this.pos.sales().filter((s) => dayKey(new Date(s.date)) === k).reduce((a, s) => a + s.total, 0);
  }));
  protected readonly methods = computed(() => [
    this.pos.sales().filter((s) => s.method === 'cash').length, this.pos.sales().filter((s) => s.method === 'card').length]);
  protected readonly top = computed(() => {
    const m = new Map<string, number>();
    for (const s of this.pos.sales()) for (const l of s.lines) m.set(l.name, (m.get(l.name) ?? 0) + l.qty);
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  });
  protected readonly cashiers = computed(() => {
    const m = new Map<string, { count: number; total: number }>();
    for (const s of this.pos.sales()) { const c = m.get(s.cashier) ?? { count: 0, total: 0 }; c.count++; c.total += s.total; m.set(s.cashier, c); }
    return [...m.entries()].sort((a, b) => b[1].total - a[1].total);
  });
  protected readonly kpis = computed(() => {
    const today = dayKey(new Date());
    const t = this.pos.sales().filter((s) => dayKey(new Date(s.date)) === today);
    const all = this.pos.sales();
    const sum = all.reduce((a, s) => a + s.total, 0);
    return [
      { icon: '💰', label: 'مبيعات اليوم', value: egp(t.reduce((a, s) => a + s.total, 0)) },
      { icon: '🧾', label: 'فواتير اليوم', value: num(t.length) },
      { icon: '📊', label: 'إجمالي المبيعات', value: egp(sum) },
      { icon: '🧮', label: 'متوسط الفاتورة', value: egp(all.length ? sum / all.length : 0) },
    ];
  });
}
