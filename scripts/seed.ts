/**
 * Seeds (or resets) the demo data in Firestore.
 *   npm run seed            -> this app's demo data
 * It signs in anonymously (Authentication > Anonymous must be enabled), then replaces every
 * document in the app's collections with the sample data. All sample data is fictional.
 */
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import { collection, doc, getDocs, getFirestore, writeBatch } from 'firebase/firestore';
import { firebaseConfig } from '../shared/firebase-config';
import { seed as pos } from '../projects/pos/src/app/core/pos.seed';

const apps: Record<string, () => Record<string, any[]>> = { pos };

async function main() {
  const wanted = process.argv.slice(2).filter((a) => a in apps);
  const names = wanted.length ? wanted : Object.keys(apps);
  const fb = initializeApp(firebaseConfig);
  const db = getFirestore(fb);
  await signInAnonymously(getAuth(fb));

  for (const app of names) {
    const data = apps[app]();
    for (const [key, rows] of Object.entries(data)) {
      const name = `${app}_${key}`;
      const existing = await getDocs(collection(db, name));
      const ops: Array<(b: ReturnType<typeof writeBatch>) => void> = [];
      const ids = new Set(rows.map((r) => String(r.id)));
      existing.docs.filter((d) => !ids.has(d.id)).forEach((d) => ops.push((b) => b.delete(d.ref)));
      rows.forEach((r) => ops.push((b) => b.set(doc(db, name, String(r.id)), JSON.parse(JSON.stringify(r)))));
      for (let i = 0; i < ops.length; i += 400) {
        const b = writeBatch(db);
        ops.slice(i, i + 400).forEach((o) => o(b));
        await b.commit();
      }
      console.log(`${name}: ${rows.length} documents`);
    }
  }
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
