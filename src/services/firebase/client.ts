import { FirebaseApp, initializeApp } from 'firebase/app';
import { AppCheck, initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';
import { Auth, getAuth, GoogleAuthProvider, OAuthProvider } from 'firebase/auth';
import {
  CACHE_SIZE_UNLIMITED,
  doc,
  Firestore,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { FirebaseStorage, getStorage } from 'firebase/storage';
import firebaseConfig from '../../../firebase-applet-config.json';

function hasValidFirebaseConfig(): boolean {
  return Boolean(
    firebaseConfig &&
      firebaseConfig.apiKey &&
      firebaseConfig.projectId &&
      firebaseConfig.projectId !== 'remixed-project-id' &&
      firebaseConfig.appId
  );
}

export const isFirebaseConfigured = hasValidFirebaseConfig();

const appCheckSiteKey =
  (import.meta.env.VITE_FIREBASE_APPCHECK_SITE_KEY as string | undefined)?.trim() ||
  (firebaseConfig.recaptchaSiteKey || '').trim();

export const isAppCheckConfigured = Boolean(isFirebaseConfigured && appCheckSiteKey);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;
let appCheck: AppCheck | null = null;
let googleProvider: GoogleAuthProvider | null = null;
let appleProvider: OAuthProvider | null = null;

function createFirestoreInstance(firebaseApp: FirebaseApp): Firestore {
  const databaseId = firebaseConfig.firestoreDatabaseId;
  try {
    const cacheConfig = {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
        cacheSizeBytes: CACHE_SIZE_UNLIMITED,
      }),
    };
    return databaseId
      ? initializeFirestore(firebaseApp, cacheConfig, databaseId)
      : initializeFirestore(firebaseApp, cacheConfig);
  } catch {
    return databaseId ? getFirestore(firebaseApp, databaseId) : getFirestore(firebaseApp);
  }
}

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig);
  db = createFirestoreInstance(app);
  auth = getAuth(app);
  storage = getStorage(app);
  googleProvider = new GoogleAuthProvider();
  googleProvider.addScope('email');
  googleProvider.addScope('profile');
  googleProvider.setCustomParameters({ prompt: 'select_account' });
  appleProvider = new OAuthProvider('apple.com');
  appleProvider.addScope('email');
  appleProvider.addScope('name');
  appleProvider.setCustomParameters({ locale: 'pl' });

  if (appCheckSiteKey) {
    try {
      appCheck = initializeAppCheck(app, {
        provider: new ReCaptchaV3Provider(appCheckSiteKey),
        isTokenAutoRefreshEnabled: true,
      });
    } catch (err) {
      console.warn('Nie udało się zainicjować Firebase App Check:', err);
    }
  }
}

export function syncOAuthProviderLocale(languageCode: string): void {
  const safeLocale = (languageCode || 'pl').trim() || 'pl';
  if (auth) {
    auth.languageCode = safeLocale;
  }
  if (appleProvider) {
    appleProvider.setCustomParameters({ locale: safeLocale });
  }
  if (googleProvider) {
    googleProvider.setCustomParameters({ prompt: 'select_account', hl: safeLocale });
  }
}

async function testConnection(): Promise<void> {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export { app, auth, db, storage, appCheck, googleProvider, appleProvider, firebaseConfig };
