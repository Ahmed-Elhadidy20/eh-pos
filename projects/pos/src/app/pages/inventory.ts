import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { egp, num } from '@shared/format';
import { Item, PosService } from '../core/pos.service';

type Draft = Omit<Item, 'id'> & { id?: number };

@Component({
  selector: 'app-inventory',
  imports: [FormsModule],
  template: `
    <div class="card">
      <div class="toolbar" style="margin-bottom: 14px">
        <input class="input grow" placeholder="🔍 ابحث في المخزون" [ngModel]="q()" (ngModelChange)="q.set($event)" />
        <label class="row small"><input type="checkbox" [ngModel]="lowOnly()" (ngModelChange)="lowOnly.set($event)" /> المنخفض فقط</label>
        <button class="btn primary" (click)="draft.set({ name: '', category: '', price: 0, stock: 0, emoji: '📦' })">＋ صنف جديد</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>الصنف</th><th>الفئة</th><th>السعر</th><th>الكمية</th><th>الحالة</th><th></th></tr></thead>
          <tbody>
            @for (i of list(); track i.id) {
              <tr>
                <td>{{ i.emoji }} {{ i.name }}</td><td>{{ i.category }}</td><td>{{ egp(i.price) }}</td><td class="bold">{{ n(i.stock) }}</td>
                <td><span class="badge" [class]="i.stock === 0 ? 'badge b-danger' : i.stock <= 20 ? 'badge b-warn' : 'badge b-success'">{{ i.stock === 0 ? 'نفذ' : i.stock <= 20 ? 'منخفض' : 'متوفر' }}</span></td>
                <td class="row"><button class="btn sm" (click)="pos.restock(i.id, 20)">＋٢٠ توريد</button><button class="btn sm" (click)="draft.set({ ...i })">تعديل</button></td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
    @if (draft(); as d) {
      <div class="modal-back" (click)="draft.set(null)">
        <form class="modal" (click)="$event.stopPropagation()" (ngSubmit)="submit()">
          <h2>{{ d.id ? 'تعديل صنف' : 'صنف جديد' }}</h2>
          <div class="form-grid">
            <div class="field full"><label>الاسم</label><input class="input" name="n" required [(ngModel)]="d.name" /></div>
            <div class="field"><label>الفئة</label><input class="input" name="c" required [(ngModel)]="d.category" /></div>
            <div class="field"><label>الأيقونة</label><input class="input" name="e" [(ngModel)]="d.emoji" /></div>
            <div class="field"><label>السعر</label><input class="input" type="number" min="0" name="p" required [(ngModel)]="d.price" /></div>
            <div class="field"><label>الكمية</label><input class="input" type="number" min="0" name="s" required [(ngModel)]="d.stock" /></div>
          </div>
          <div class="actions"><button class="btn primary" type="submit">حفظ</button><button class="btn" type="button" (click)="draft.set(null)">إلغاء</button></div>
        </form>
      </div>
    }
  `,
})
export class Inventory {
  protected readonly pos = inject(PosService);
  protected readonly egp = egp;
  protected readonly n = num;
  protected readonly q = signal('');
  protected readonly lowOnly = signal(false);
  protected readonly draft = signal<Draft | null>(null);
  protected readonly list = computed(() => this.pos.items().filter((i) =>
    (!this.lowOnly() || i.stock <= 20) && (!this.q() || (i.name + i.category).includes(this.q().trim()))));

  submit() {
    const d = this.draft();
    if (!d?.name || !d.category) return;
    this.pos.saveItem({ ...d, price: +d.price, stock: +d.stock });
    this.draft.set(null);
  }
}
