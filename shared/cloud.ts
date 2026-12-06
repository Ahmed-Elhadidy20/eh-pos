import { Component, effect, signal, WritableSignal } from '@angular/core';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import { collection, doc, getDocs, getFirestore, writeBatch } from 'firebase/firestore';
import { save } from './format';

import { firebaseConfig } from './firebase-config';

export type CloudStatus = 'connecting' | 'online' | 'offline';
/** Global connection state, shown by <sync-badge>. */
export const cloudStatus = signal<CloudStatus>('connecting');

const fb = initializeApp(firebaseConfig);
const db = getFirestore(fb);
const auth = getAuth(fb);

type Row = { id: number } & Record<string, unknown>;
type Sigs = Record<string, WritableSignal<any[]>>;

const stable = (v: unknown): string =>
  JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x));
const withTimeout = <T>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

/**
 * Keeps a set of signals (each an array of rows with a numeric `id`) in sync with Firestore.
 * Collection name is `<app>_<key>`, document id is the row id.
 * - Starts from the local cache so the UI never waits for the network.
 * - After the first successful pull, remote data replaces the cache.
 * - Changes are written as a diff (only changed or deleted rows), debounced.
 * - If Firestore is unreachable the app keeps working on the local cache and `cloudStatus` becomes 'offline'.
 * Must be created in an injection context (a service constructor).
 */
export class CloudSync {
  private known = new Map<string, string>();
  private ready = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private writing: Promise<void> = Promise.resolve();

  constructor(
    private readonly app: string,
    private readonly cacheKey: string,
    private readonly sigs: Sigs,
    private readonly order: Record<string, (a: any, b: any) => number> = {},
  ) {
    effect(() => {
      const snap = this.snapshot();
      save(this.cacheKey, snap);
      if (this.ready) this.schedulePush(snap);
    });
    void this.pull();
  }

  private snapshot() {
    return Object.fromEntries(Object.entries(this.sigs).map(([k, s]) => [k, s()]));
  }
  private col(key: string) { return `${this.app}_${key}`; }

  private async pull() {
    try {
      // The security rules require a signed-in user for reads too. Anonymous sign-in keeps
      // the demo open to a visitor without an account, and keeps writes working.
      if (!auth.currentUser) await withTimeout(signInAnonymously(auth), 9000);
      const keys = Object.keys(this.sigs);
      const results = await withTimeout(Promise.all(keys.map((k) => getDocs(collection(db, this.col(k))))), 9000);
      const total = results.reduce((n, r) => n + r.size, 0);
      if (total > 0) {
        results.forEach((snap, i) => {
          const key = keys[i];
          const rows = snap.docs.map((d) => d.data() as Row);
          rows.sort(this.order[key] ?? ((a, b) => a.id - b.id));
          rows.forEach((r) => this.known.set(`${key}/${r.id}`, stable(r)));
          this.sigs[key].set(rows);
        });
      }
      this.ready = true;
      cloudStatus.set('online');
      // Empty backend: publish the current (seed) data so the next visitor sees it too.
      if (total === 0) this.schedulePush(this.snapshot());
    } catch {
      cloudStatus.set('offline');
    }
  }

  private schedulePush(snap: Record<string, any[]>) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.writing = this.writing.then(() => this.push(snap)); }, 700);
  }

  private async push(snap: Record<string, any[]>) {
    try {
      const ops: Array<(b: ReturnType<typeof writeBatch>) => void> = [];
      const seen = new Set<string>();
      for (const [key, rows] of Object.entries(snap)) {
        for (const raw of rows) {
          const row = JSON.parse(JSON.stringify(raw)) as Row;
          const id = `${key}/${row.id}`;
          seen.add(id);
          const s = stable(row);
          if (this.known.get(id) !== s) ops.push((b) => b.set(doc(db, this.col(key), String(row.id)), row));
          this.known.set(id, s);
        }
      }
      for (const id of [...this.known.keys()]) {
        if (seen.has(id)) continue;
        const [key, rid] = id.split('/');
        ops.push((b) => b.delete(doc(db, this.col(key), rid)));
        this.known.delete(id);
      }
      if (!ops.length) return;
      if (!auth.currentUser) await withTimeout(signInAnonymously(auth), 9000);
      for (let i = 0; i < ops.length; i += 400) {
        const b = writeBatch(db);
        ops.slice(i, i + 400).forEach((o) => o(b));
        await withTimeout(b.commit(), 15000);
      }
      cloudStatus.set('online');
    } catch {
      // Rows stay in the local cache; show the offline notice instead of failing silently.
      this.known.clear();
      cloudStatus.set('offline');
    }
  }
}

/** Small status pill. Put <sync-badge /> once in the app shell. */
@Component({
  selector: 'sync-badge',
  template: `<div [class]="'sync ' + s()">{{ text[s()] }}</div>`,
  styles: [`
    .sync{position:fixed;bottom:6px;left:6px;z-index:60;font:600 11px/1 system-ui,sans-serif;padding:5px 9px;border-radius:99px;pointer-events:none;
      background:#fff;color:#475569;border:1px solid #e2e8f0;box-shadow:0 1px 4px #0002;opacity:.9}
    .sync.online{color:#047857}
    .sync.offline{background:#fffbeb;color:#92400e;border-color:#fcd34d;max-width:calc(100vw - 12px);line-height:1.4}
  `],
})
export class SyncBadge {
  readonly s = cloudStatus;
  readonly text: Record<CloudStatus, string> = {
    connecting: '… جارٍ الاتصال بقاعدة البيانات',
    online: '● متصل بقاعدة البيانات (Firebase)',
    offline: '⚠ تعذر الاتصال بالخادم. البيانات المعروضة محفوظة على جهازك والتعديلات لن تُرفع الآن.',
  };
}
