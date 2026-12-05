import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { egp } from '@shared/format';
import { PosService, Sale } from '../core/pos.service';

@Component({
  selector: 'app-sales',
  imports: [FormsModule],
  template: `
    <div class="card">
      <div class="toolbar" style="margin-bottom: 14px">
        <input class="input grow" placeholder="🔍 رقم الفاتورة أو اسم الكاشير" [ngModel]="q()" (ngModelChange)="q.set($event)" />
        <select class="select" style="width: 150px" [ngModel]="method()" (ngModelChange)="method.set($event)">
          <option value="">كل طرق الدفع</option><option value="cash">نقدًا</option><option value="card">بطاقة</option>
        </select>
        <button class="btn" (click)="exportCsv()">⬇️ تصدير CSV</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>رقم</th><th>التاريخ</th><th>الأصناف</th><th>الكاشير</th><th>الدفع</th><th>الإجمالي</th><th></th></tr></thead>
          <tbody>
            @for (s of page(); track s.id) {
              <tr>
                <td class="bold">#{{ s.id }}</td>
                <td>{{ when(s) }}</td>
                <td>{{ count(s) }}</td>
                <td>{{ s.cashier }}</td>
                <td><span class="badge" [class]="s.method === 'cash' ? 'badge b-success' : 'badge b-info'">{{ s.method === 'cash' ? 'نقدًا' : 'بطاقة' }}</span></td>
                <td>{{ egp(s.total) }}</td>
                <td><button class="btn sm" (click)="view.set(s)">عرض</button></td>
              </tr>
            } @empty { <tr><td colspan="7" class="empty">لا توجد فواتير</td></tr> }
          </tbody>
        </table>
      </div>
      <div class="toolbar" style="margin-top: 14px; justify-content: space-between">
        <span class="muted small">{{ filtered().length }} فاتورة</span>
        <div class="row">
          <button class="btn sm" (click)="p.set(p() - 1)" [disabled]="p() === 0">السابق</button>
          <span class="small">{{ p() + 1 }} / {{ pages() }}</span>
          <button class="btn sm" (click)="p.set(p() + 1)" [disabled]="p() + 1 >= pages()">التالي</button>
        </div>
      </div>
    </div>
    @if (view(); as s) {
      <div class="modal-back" (click)="view.set(null)">
        <div class="modal" (click)="$event.stopPropagation()">
          <h2>فاتورة #{{ s.id }}</h2>
          <div class="muted small" style="margin-bottom: 10px">{{ when(s) }} · الكاشير {{ s.cashier }}</div>
          @for (l of s.lines; track l.name) {
            <div class="row" style="justify-content: space-between; padding: 4px 0"><span>{{ l.qty }} × {{ l.name }}</span><span>{{ egp(l.qty * l.price) }}</span></div>
          }
          <hr style="margin: 10px 0; border: none; border-top: 1px dashed var(--border)" />
          <div class="row" style="justify-content: space-between"><span>ضريبة</span><span>{{ egp(s.tax) }}</span></div>
          <div class="row bold" style="justify-content: space-between"><span>الإجمالي</span><span>{{ egp(s.total) }}</span></div>
          <div class="actions"><button class="btn" (click)="view.set(null)">إغلاق</button></div>
        </div>
      </div>
    }
  `,
})
export class Sales {
  private readonly pos = inject(PosService);
  protected readonly egp = egp;
  protected readonly q = signal('');
  protected readonly method = signal('');
  protected readonly p = signal(0);
  protected readonly view = signal<Sale | null>(null);

  protected readonly filtered = computed(() => this.pos.sales().filter((s) =>
    (!this.method() || s.method === this.method()) && (!this.q() || String(s.id).includes(this.q().trim()) || s.cashier.includes(this.q().trim()))));
  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.filtered().length / 12)));
  protected readonly page = computed(() => this.filtered().slice(this.p() * 12, this.p() * 12 + 12));

  when = (s: Sale) => new Date(s.date).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' });
  count = (s: Sale) => s.lines.reduce((n, l) => n + l.qty, 0);

  exportCsv() {
    const rows = [['id', 'date', 'cashier', 'method', 'total'], ...this.filtered().map((s) => [s.id, s.date, s.cashier, s.method, s.total])];
    const blob = new Blob(['\ufeff' + rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'sales.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  }
}
