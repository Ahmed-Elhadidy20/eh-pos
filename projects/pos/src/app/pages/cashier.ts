import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { egp } from '@shared/format';
import { CASHIERS, PosService, Sale } from '../core/pos.service';

@Component({
  selector: 'app-cashier',
  imports: [FormsModule],
  styleUrl: './cashier.scss',
  template: `
    <div class="layout">
      <section class="catalog">
        <div class="toolbar">
          <input class="input grow" placeholder="🔍 ابحث عن منتج أو امسح الباركود" [ngModel]="q()" (ngModelChange)="q.set($event)" />
        </div>
        <div class="chips">
          @for (c of categories(); track c) {
            <button class="chip" [class.on]="cat() === c" (click)="cat.set(c)">{{ c }}</button>
          }
        </div>
        <div class="products">
          @for (i of list(); track i.id) {
            <button class="prod" [disabled]="i.stock === 0" (click)="add(i)">
              <span class="e">{{ i.emoji }}</span>
              <span class="n">{{ i.name }}</span>
              <span class="p">{{ egp(i.price) }}</span>
              <span class="s" [class.low]="i.stock <= 10">{{ i.stock === 0 ? 'نفذ' : 'متاح ' + i.stock }}</span>
            </button>
          } @empty { <div class="empty">لا توجد منتجات مطابقة</div> }
        </div>
      </section>

      <aside class="card cart">
        <h3>الفاتورة الحالية
          <select class="select" style="width: 110px; padding: 4px 8px" [ngModel]="pos.cashier()" (ngModelChange)="pos.cashier.set($event)">
            @for (c of cashiers; track c) { <option>{{ c }}</option> }
          </select>
        </h3>
        <div class="lines">
          @for (l of pos.cartDetailed(); track l.itemId) {
            <div class="line">
              <span class="e">{{ l.item.emoji }}</span>
              <div class="grow"><div class="bold small">{{ l.item.name }}</div><div class="muted small">{{ egp(l.item.price) }}</div></div>
              <div class="qty">
                <button (click)="pos.setQty(l.itemId, l.qty - 1)">−</button>
                <b>{{ l.qty }}</b>
                <button (click)="pos.setQty(l.itemId, l.qty + 1)">＋</button>
              </div>
              <b class="lt">{{ egp(l.item.price * l.qty) }}</b>
            </div>
          } @empty { <div class="empty">السلة فارغة. اضغط على منتج لإضافته 👈</div> }
        </div>
        <div class="sum">
          <div class="r"><span>المجموع</span><b>{{ egp(pos.subtotal()) }}</b></div>
          <div class="r"><span>خصم
            <select class="select" style="width: 80px; padding: 2px 6px" [ngModel]="pos.discountPct()" (ngModelChange)="pos.discountPct.set(+$event)">
              <option [ngValue]="0">٠٪</option><option [ngValue]="5">٥٪</option><option [ngValue]="10">١٠٪</option><option [ngValue]="15">١٥٪</option>
            </select></span><b>- {{ egp(pos.discount()) }}</b></div>
          <div class="r"><span>ضريبة القيمة المضافة (١٤٪)</span><b>{{ egp(pos.tax()) }}</b></div>
          <div class="r total"><span>الإجمالي</span><b>{{ egp(pos.total()) }}</b></div>
        </div>
        <div class="row">
          <button class="btn danger" [disabled]="!pos.count()" (click)="pos.clear()">إلغاء</button>
          <button class="btn success grow" [disabled]="!pos.count()" (click)="pay.set(true); paid = pos.total()">💳 دفع ({{ pos.count() }})</button>
        </div>
      </aside>
    </div>

    @if (pay()) {
      <div class="modal-back" (click)="pay.set(false)">
        <div class="modal" (click)="$event.stopPropagation()">
          <h2>إتمام الدفع</h2>
          <div class="big">{{ egp(pos.total()) }}</div>
          <div class="chips" style="justify-content: center; margin: 12px 0">
            <button class="chip" [class.on]="method() === 'cash'" (click)="method.set('cash')">💵 نقدًا</button>
            <button class="chip" [class.on]="method() === 'card'" (click)="method.set('card')">💳 بطاقة</button>
          </div>
          @if (method() === 'cash') {
            <div class="field"><label>المبلغ المدفوع</label><input class="input" type="number" [(ngModel)]="paid" /></div>
            <div class="chips" style="margin-top: 8px">
              @for (q of quick(); track q) { <button class="chip" (click)="paid = q">{{ egp(q) }}</button> }
            </div>
            <div class="change" [class.bad]="paid < pos.total()">
              {{ paid >= pos.total() ? 'الباقي للعميل: ' + egp(paid - pos.total()) : 'المبلغ أقل من الإجمالي' }}
            </div>
          } @else {
            <p class="muted" style="text-align: center">عرض تجريبي: سيتم تسجيل الدفع بالبطاقة دون أي عملية حقيقية.</p>
          }
          <div class="actions">
            <button class="btn success" [disabled]="method() === 'cash' && paid < pos.total()" (click)="confirm()">تأكيد وطباعة الإيصال</button>
            <button class="btn" (click)="pay.set(false)">رجوع</button>
          </div>
        </div>
      </div>
    }

    @if (receipt(); as r) {
      <div class="modal-back" (click)="receipt.set(null)">
        <div class="modal receipt" (click)="$event.stopPropagation()">
          <div class="center"><b style="font-size: 18px">🛒 سوبر ماركت تجريبي</b><div class="muted small">إيصال رقم #{{ r.id }}</div><div class="muted small">{{ now(r) }}</div></div>
          <hr />
          @for (l of r.lines; track l.name) {
            <div class="r"><span>{{ l.qty }} × {{ l.name }}</span><span>{{ egp(l.qty * l.price) }}</span></div>
          }
          <hr />
          <div class="r"><span>المجموع</span><span>{{ egp(r.subtotal) }}</span></div>
          @if (r.discount) { <div class="r"><span>خصم</span><span>- {{ egp(r.discount) }}</span></div> }
          <div class="r"><span>ضريبة ١٤٪</span><span>{{ egp(r.tax) }}</span></div>
          <div class="r bold"><span>الإجمالي</span><span>{{ egp(r.total) }}</span></div>
          <div class="r muted small"><span>{{ r.method === 'cash' ? 'نقدًا' : 'بطاقة' }}</span><span>الكاشير: {{ r.cashier }}</span></div>
          <div class="center muted small" style="margin-top: 10px">شكرًا لزيارتكم</div>
          <div class="actions no-print">
            <button class="btn primary" (click)="print()">🖨️ طباعة</button>
            <button class="btn" (click)="receipt.set(null)">فاتورة جديدة</button>
          </div>
        </div>
      </div>
    }
  `,
})
export class Cashier {
  protected readonly pos = inject(PosService);
  protected readonly egp = egp;
  protected readonly cashiers = CASHIERS;
  protected readonly q = signal('');
  protected readonly cat = signal('الكل');
  protected readonly pay = signal(false);
  protected readonly method = signal<'cash' | 'card'>('cash');
  protected readonly receipt = signal<Sale | null>(null);
  protected paid = 0;

  protected readonly categories = computed(() => ['الكل', ...new Set(this.pos.items().map((i) => i.category))]);
  protected readonly list = computed(() =>
    this.pos.items().filter((i) => (this.cat() === 'الكل' || i.category === this.cat()) && (!this.q() || i.name.includes(this.q().trim()))));
  protected readonly quick = computed(() => {
    const t = Math.ceil(this.pos.total());
    return [...new Set([t, Math.ceil(t / 50) * 50, Math.ceil(t / 100) * 100, Math.ceil(t / 200) * 200])];
  });

  add(i: Parameters<PosService['add']>[0]) { this.pos.add(i); }
  confirm() {
    const sale = this.pos.checkout(this.method(), this.method() === 'cash' ? this.paid : this.pos.total());
    this.pay.set(false);
    this.receipt.set(sale);
  }
  now(s: Sale) { return new Date(s.date).toLocaleString('ar-EG'); }
  print() { window.print(); }
}
