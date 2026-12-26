/**
 * Jednorazowy eksport kolekcji Firestore do plików JSON przed importem na VPS Mikrus.
 *
 * Uruchomienie lokalnie (wymaga pobranego klucza konta usługi z Firebase Console):
 *   GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json node vps/scripts/export-firestore.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const COLLECTIONS = [
  'users',
  'posts',
  'postComments',
  'postLikes',
  'savedPosts',
  'clips',
  'clipPolls',
  'clipPollVotes',
  'clipVotes',
  'clipComments',
  'savedClips',
  'follows',
  'followRequests',
  'moments',
  'momentLikes',
  'conversations',
  'messages',
  'notifications',
  'blocks',
  'reports',
];

const databaseId = process.env.FIRESTORE_DATABASE_ID || '(default)';
const outDir = path.resolve(process.cwd(), 'vps/export');

initializeApp({ credential: applicationDefault() });
const db = databaseId === '(default)' ? getFirestore() : getFirestore(databaseId);

fs.mkdirSync(outDir, { recursive: true });

for (const name of COLLECTIONS) {
  const snap = await db.collection(name).get();
  const rows = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  const targetFile = path.join(outDir, `${name}.json`);
  fs.writeFileSync(targetFile, JSON.stringify(rows, null, 2), 'utf8');
  console.log(`Exported ${name}: ${rows.length} docs -> ${targetFile}`);
}

console.log('Done! Import JSON files into PostgreSQL on your Mikrus VPS.');
