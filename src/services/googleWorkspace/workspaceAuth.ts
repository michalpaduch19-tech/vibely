import {
  GoogleAuthProvider,
  linkWithPopup,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  User as FirebaseUser,
} from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../firebase/client';

/**
 * Exact combined Google Workspace scopes configured via set_up_oauth.
 */
export const GOOGLE_WORKSPACE_SCOPES: string[] = [
  'https://mail.google.com/',
  'https://www.googleapis.com/auth/gmail.addons.current.action.compose',
  'https://www.googleapis.com/auth/gmail.addons.current.message.action',
  'https://www.googleapis.com/auth/gmail.addons.current.message.metadata',
  'https://www.googleapis.com/auth/gmail.addons.current.message.readonly',
  'https://www.googleapis.com/auth/gmail.compose',
  'https://www.googleapis.com/auth/gmail.insert',
  'https://www.googleapis.com/auth/gmail.labels',
  'https://www.googleapis.com/auth/gmail.metadata',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.settings.basic',
  'https://www.googleapis.com/auth/gmail.settings.sharing',
  'https://www.googleapis.com/auth/contacts',
  'https://www.googleapis.com/auth/contacts.other.readonly',
  'https://www.googleapis.com/auth/contacts.readonly',
  'https://www.googleapis.com/auth/directory.readonly',
  'https://www.googleapis.com/auth/user.addresses.read',
  'https://www.googleapis.com/auth/user.birthday.read',
  'https://www.googleapis.com/auth/user.emails.read',
  'https://www.googleapis.com/auth/user.gender.read',
  'https://www.googleapis.com/auth/user.organization.read',
  'https://www.googleapis.com/auth/user.phonenumbers.read',
];

// Strictly in-memory token cache (never stored in localStorage / sessionStorage).
let cachedWorkspaceAccessToken: string | null = null;
let cachedWorkspaceEmail: string | null = null;
let listenerInitialized = false;

type WorkspaceTokenListener = (state: {
  connected: boolean;
  accessToken: string | null;
  email: string | null;
}) => void;

const listeners = new Set<WorkspaceTokenListener>();

function emitState(): void {
  const snapshot = {
    connected: Boolean(cachedWorkspaceAccessToken),
    accessToken: cachedWorkspaceAccessToken,
    email: cachedWorkspaceEmail,
  };
  listeners.forEach((cb) => cb(snapshot));
}

function ensureAuthStateCleanupListener(): void {
  if (listenerInitialized || !auth) return;
  listenerInitialized = true;
  onAuthStateChanged(auth, (user: FirebaseUser | null) => {
    if (!user) {
      cachedWorkspaceAccessToken = null;
      cachedWorkspaceEmail = null;
      emitState();
    }
  });
}

export function setWorkspaceAccessToken(token: string | null, email?: string | null): void {
  ensureAuthStateCleanupListener();
  cachedWorkspaceAccessToken = token && token.trim() ? token.trim() : null;
  cachedWorkspaceEmail = cachedWorkspaceAccessToken ? email ?? auth?.currentUser?.email ?? null : null;
  emitState();
}

export function clearWorkspaceAccessToken(): void {
  cachedWorkspaceAccessToken = null;
  cachedWorkspaceEmail = null;
  emitState();
}

export function getWorkspaceAccessToken(): string | null {
  ensureAuthStateCleanupListener();
  return cachedWorkspaceAccessToken;
}

export function getWorkspaceConnectedEmail(): string | null {
  ensureAuthStateCleanupListener();
  return cachedWorkspaceEmail;
}

export function isWorkspaceConnected(): boolean {
  return Boolean(cachedWorkspaceAccessToken);
}

export function subscribeWorkspaceToken(cb: WorkspaceTokenListener): () => void {
  ensureAuthStateCleanupListener();
  listeners.add(cb);
  cb({
    connected: Boolean(cachedWorkspaceAccessToken),
    accessToken: cachedWorkspaceAccessToken,
    email: cachedWorkspaceEmail,
  });
  return () => {
    listeners.delete(cb);
  };
}

export function buildWorkspaceGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of GOOGLE_WORKSPACE_SCOPES) {
    provider.addScope(scope);
  }
  provider.setCustomParameters({
    prompt: 'consent select_account',
    include_granted_scopes: 'true',
  });
  return provider;
}

/**
 * Connects Gmail and Google Contacts via client-side Firebase popup OAuth.
 * Keeps the resulting OAuth access token strictly in memory.
 */
export async function connectGoogleWorkspace(): Promise<{
  user: FirebaseUser;
  accessToken: string;
  email: string | null;
}> {
  if (!auth || !isFirebaseConfigured) {
    throw new Error('Firebase Auth nie jest skonfigurowane.');
  }
  ensureAuthStateCleanupListener();
  const provider = buildWorkspaceGoogleProvider();
  const currentUser = auth.currentUser;

  let result;
  if (currentUser) {
    const hasGoogle = currentUser.providerData.some((p) => p.providerId === 'google.com');
    if (hasGoogle) {
      result = await reauthenticateWithPopup(currentUser, provider);
    } else {
      try {
        result = await linkWithPopup(currentUser, provider);
      } catch (err) {
        const code = (err as { code?: string })?.code || '';
        if (
          code === 'auth/credential-already-in-use' ||
          code === 'auth/provider-already-linked'
        ) {
          result = await reauthenticateWithPopup(currentUser, provider);
        } else {
          throw err;
        }
      }
    }
  } else {
    result = await signInWithPopup(auth, provider);
  }

  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('Nie udało się uzyskać tokenu dostępu Google Workspace. Spróbuj ponownie.');
  }

  const email = result.user.email ?? currentUser?.email ?? null;
  setWorkspaceAccessToken(credential.accessToken, email);
  return {
    user: result.user,
    accessToken: credential.accessToken,
    email,
  };
}
