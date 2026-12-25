import { FirebaseError } from 'firebase/app';
import {
  browserLocalPersistence,
  ConfirmationResult,
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  getRedirectResult,
  RecaptchaVerifier,
  reauthenticateWithCredential,
  reauthenticateWithPhoneNumber,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updatePassword,
  updateProfile,
  User as FirebaseAuthUser,
} from 'firebase/auth';
import { getActiveLanguage, getTranslations } from '../../i18n';
import { AppLanguage } from '../../types/vibe';
import {
  appleProvider,
  auth,
  googleProvider,
  isFirebaseConfigured,
  syncOAuthProviderLocale,
} from './client';

export type AuthProviderType = 'password' | 'google' | 'apple' | 'phone' | 'other';

export type ExternalAuthOutcome =
  | { user: FirebaseAuthUser; redirected: false }
  | { user: null; redirected: true };

const PENDING_OAUTH_REDIRECT_KEY = 'vibely_pending_oauth_redirect';

let persistenceInitialized = false;

async function ensureLocalPersistence(): Promise<void> {
  if (!auth || persistenceInitialized) return;
  try {
    await setPersistence(auth, browserLocalPersistence);
    persistenceInitialized = true;
  } catch {
    // Fallback gracefully if environment blocks persistence change
  }
}

export function isAccountVerified(user: FirebaseAuthUser | null | undefined): boolean {
  if (!user) return false;
  if (user.emailVerified) return true;
  if (Boolean(user.phoneNumber)) return true;
  return user.providerData.some(
    (p) => p.providerId === 'phone' || p.providerId === 'apple.com'
  );
}

export function mapFirebaseAuthError(
  error: unknown,
  language: AppLanguage = getActiveLanguage(),
  providerContext?: AuthProviderType
): string {
  const code = error instanceof FirebaseError ? error.code : '';
  const t = getTranslations(language);

  switch (code) {
    case 'auth/email-already-in-use':
      return t.errors.authEmailInUse;
    case 'auth/invalid-email':
      return t.errors.authInvalidEmail;
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return t.errors.authInvalidCredential;
    case 'auth/weak-password':
      return t.errors.authWeakPassword;
    case 'auth/too-many-requests':
      return t.errors.authTooManyRequests;
    case 'auth/operation-not-allowed':
      if (providerContext === 'apple' && t.errors.authAppleNotEnabled) {
        return t.errors.authAppleNotEnabled;
      }
      if (providerContext === 'phone' && t.errors.authPhoneNotEnabled) {
        return t.errors.authPhoneNotEnabled;
      }
      if (providerContext === 'google' && t.errors.authGoogleNotEnabled) {
        return t.errors.authGoogleNotEnabled;
      }
      return t.errors.authOperationNotAllowed;
    case 'auth/unauthorized-domain':
      return (
        t.errors.authUnauthorizedDomain ||
        'This domain is not authorized in Firebase Console → Authentication → Settings → Authorized domains.'
      );
    case 'auth/web-storage-unsupported':
      return (
        t.errors.authWebStorageUnsupported ||
        t.errors.authPopupBlocked
      );
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      if (providerContext === 'apple' && t.errors.authApplePopupClosed) {
        return t.errors.authApplePopupClosed;
      }
      return t.errors.authPopupClosed;
    case 'auth/popup-blocked':
      return t.errors.authPopupBlocked;
    case 'auth/requires-recent-login':
      return t.errors.authRequiresRecentLogin;
    case 'auth/network-request-failed':
      return t.errors.authNetworkFailed;
    case 'auth/user-disabled':
      return t.errors.authUserDisabled;
    case 'auth/invalid-phone-number':
    case 'auth/missing-phone-number':
      return t.errors.authInvalidPhoneNumber;
    case 'auth/invalid-verification-code':
    case 'auth/missing-verification-code':
      return t.errors.authInvalidVerificationCode;
    case 'auth/code-expired':
      return t.errors.authCodeExpired;
    case 'auth/captcha-check-failed':
    case 'auth/missing-app-credential':
    case 'auth/invalid-app-credential':
    case 'auth/app-not-authorized':
    case 'auth/missing-or-invalid-nonce':
      return t.errors.authCaptchaFailed;
    case 'auth/quota-exceeded':
    case 'auth/billing-not-enabled':
      return t.errors.authSmsQuotaOrBilling;
    case 'auth/account-exists-with-different-credential':
    case 'auth/credential-already-in-use':
      return t.errors.authAccountExistsDifferentCredential;
    default:
      if (error instanceof Error && error.message.trim()) {
        return error.message;
      }
      return t.errors.authUnexpected;
  }
}

function shouldFallbackToRedirect(err: unknown): boolean {
  if (!(err instanceof FirebaseError)) return false;
  return (
    err.code === 'auth/popup-blocked' ||
    err.code === 'auth/operation-not-supported-in-this-environment'
  );
}

export async function consumePendingAuthRedirectResult(): Promise<{
  user: FirebaseAuthUser | null;
  providerContext: AuthProviderType;
}> {
  if (!auth || !isFirebaseConfigured) {
    return { user: null, providerContext: 'other' };
  }
  let storedProvider: AuthProviderType = 'other';
  try {
    const raw = window.sessionStorage.getItem(PENDING_OAUTH_REDIRECT_KEY);
    if (raw === 'google' || raw === 'apple') {
      storedProvider = raw;
    }
    window.sessionStorage.removeItem(PENDING_OAUTH_REDIRECT_KEY);
  } catch {
    // Ignore storage read failure
  }

  try {
    const result = await getRedirectResult(auth);
    if (!result?.user) {
      return { user: null, providerContext: storedProvider };
    }
    const { GoogleAuthProvider } = await import('firebase/auth');
    const oauthCred = GoogleAuthProvider.credentialFromResult(result);
    if (oauthCred?.accessToken) {
      const { setWorkspaceAccessToken } = await import('../googleWorkspace/workspaceAuth');
      setWorkspaceAccessToken(oauthCred.accessToken, result.user.email);
    }
    return {
      user: result.user,
      providerContext:
        storedProvider !== 'other' ? storedProvider : getAuthProviderType(result.user),
    };
  } catch (err) {
    if (err && typeof err === 'object') {
      (err as { __vibelyProvider?: AuthProviderType }).__vibelyProvider =
        storedProvider;
    }
    throw err;
  }
}

export async function registerWithEmail(params: {
  email: string;
  password: string;
  displayName: string;
  language?: AppLanguage;
}): Promise<{ user: FirebaseAuthUser; verificationSent: boolean }> {
  const t = getTranslations(params.language ?? getActiveLanguage());
  if (!auth || !isFirebaseConfigured) {
    throw new Error(t.errors.authNotConfigured);
  }
  syncOAuthProviderLocale(params.language ?? getActiveLanguage());
  await ensureLocalPersistence();

  const credential = await createUserWithEmailAndPassword(
    auth,
    params.email.trim(),
    params.password
  );

  const safeName = params.displayName.trim().slice(0, 40);
  if (safeName) {
    await updateProfile(credential.user, { displayName: safeName });
  }

  let verificationSent = false;
  try {
    await sendEmailVerification(credential.user);
    verificationSent = true;
  } catch {
    verificationSent = false;
  }

  return { user: credential.user, verificationSent };
}

export async function loginWithEmail(
  email: string,
  password: string
): Promise<FirebaseAuthUser> {
  const t = getTranslations();
  if (!auth || !isFirebaseConfigured) {
    throw new Error(t.errors.authNotConfigured);
  }
  syncOAuthProviderLocale(getActiveLanguage());
  await ensureLocalPersistence();
  const credential = await signInWithEmailAndPassword(
    auth,
    email.trim(),
    password
  );
  return credential.user;
}

export async function loginWithGoogle(): Promise<ExternalAuthOutcome> {
  const t = getTranslations();
  if (!auth || !googleProvider || !isFirebaseConfigured) {
    throw new Error(t.errors.googleNotConfigured);
  }
  syncOAuthProviderLocale(getActiveLanguage());
  await ensureLocalPersistence();
  try {
    const credential = await signInWithPopup(auth, googleProvider);
    const { GoogleAuthProvider } = await import('firebase/auth');
    const oauthCred = GoogleAuthProvider.credentialFromResult(credential);
    if (oauthCred?.accessToken) {
      const { setWorkspaceAccessToken } = await import('../googleWorkspace/workspaceAuth');
      setWorkspaceAccessToken(oauthCred.accessToken, credential.user.email);
    }
    return { user: credential.user, redirected: false };
  } catch (err) {
    if (shouldFallbackToRedirect(err)) {
      try {
        window.sessionStorage.setItem(PENDING_OAUTH_REDIRECT_KEY, 'google');
      } catch {
        // Ignore storage errors
      }
      await signInWithRedirect(auth, googleProvider);
      return { user: null, redirected: true };
    }
    throw err;
  }
}

export async function loginWithApple(): Promise<ExternalAuthOutcome> {
  const t = getTranslations();
  if (!auth || !appleProvider || !isFirebaseConfigured) {
    throw new Error(t.errors.appleNotConfigured);
  }
  syncOAuthProviderLocale(getActiveLanguage());
  await ensureLocalPersistence();
  try {
    const credential = await signInWithPopup(auth, appleProvider);
    return { user: credential.user, redirected: false };
  } catch (err) {
    if (shouldFallbackToRedirect(err)) {
      try {
        window.sessionStorage.setItem(PENDING_OAUTH_REDIRECT_KEY, 'apple');
      } catch {
        // Ignore storage errors
      }
      await signInWithRedirect(auth, appleProvider);
      return { user: null, redirected: true };
    }
    throw err;
  }
}

export function createPhoneRecaptchaVerifier(
  containerOrId: string | HTMLElement,
  size: 'invisible' | 'normal' = 'normal'
): RecaptchaVerifier {
  const t = getTranslations();
  if (!auth || !isFirebaseConfigured) {
    throw new Error(t.errors.authNotConfigured);
  }
  syncOAuthProviderLocale(getActiveLanguage());
  if (typeof containerOrId === 'string') {
    const container =
      typeof document !== 'undefined' ? document.getElementById(containerOrId) : null;
    if (!container) {
      throw new Error(t.errors.authCaptchaFailed);
    }
    container.innerHTML = '';
    return new RecaptchaVerifier(auth, container, { size });
  }
  return new RecaptchaVerifier(auth, containerOrId, { size });
}

export function clearPhoneRecaptchaVerifier(
  verifier: RecaptchaVerifier | null | undefined,
  containerId?: string
): void {
  if (verifier) {
    try {
      verifier.clear();
    } catch {
      // Ignore already cleared reCAPTCHA widget
    }
  }
  if (containerId && typeof document !== 'undefined') {
    const el = document.getElementById(containerId);
    if (el) {
      el.innerHTML = '';
    }
  }
}

export async function sendPhoneOtp(
  phoneNumber: string,
  verifier: RecaptchaVerifier
): Promise<ConfirmationResult> {
  const t = getTranslations();
  if (!auth || !isFirebaseConfigured) {
    throw new Error(t.errors.authNotConfigured);
  }
  syncOAuthProviderLocale(getActiveLanguage());
  await ensureLocalPersistence();
  return signInWithPhoneNumber(auth, phoneNumber.trim(), verifier);
}

export async function confirmPhoneOtp(
  confirmationResult: ConfirmationResult,
  verificationCode: string
): Promise<FirebaseAuthUser> {
  const credential = await confirmationResult.confirm(verificationCode.trim());
  return credential.user;
}

export async function sendPhoneReauthOtp(
  verifier: RecaptchaVerifier
): Promise<ConfirmationResult> {
  const t = getTranslations();
  const user = auth?.currentUser;
  if (!user || !user.phoneNumber) {
    throw new Error(t.errors.noActiveSession);
  }
  syncOAuthProviderLocale(getActiveLanguage());
  return reauthenticateWithPhoneNumber(user, user.phoneNumber, verifier);
}

export async function sendPasswordReset(email: string): Promise<void> {
  const t = getTranslations();
  if (!auth || !isFirebaseConfigured) {
    throw new Error(t.errors.authNotConfigured);
  }
  syncOAuthProviderLocale(getActiveLanguage());
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerificationEmail(): Promise<void> {
  const t = getTranslations();
  if (!auth?.currentUser) {
    throw new Error(t.errors.noActiveSession);
  }
  syncOAuthProviderLocale(getActiveLanguage());
  await sendEmailVerification(auth.currentUser);
}

export async function reloadCurrentUser(): Promise<FirebaseAuthUser | null> {
  if (!auth?.currentUser) return null;
  await auth.currentUser.reload();
  await auth.currentUser.getIdToken(true);
  return auth.currentUser;
}

export async function logoutFirebase(): Promise<void> {
  try {
    const { clearWorkspaceAccessToken } = await import('../googleWorkspace/workspaceAuth');
    clearWorkspaceAccessToken();
  } catch {
    // ignore
  }
  if (!auth) return;
  await signOut(auth);
}

export function getAuthProviderType(user: FirebaseAuthUser | null): AuthProviderType {
  if (!user) return 'other';
  const ids = user.providerData.map((p) => p.providerId);
  if (ids.includes('password')) return 'password';
  if (ids.includes('google.com')) return 'google';
  if (ids.includes('apple.com')) return 'apple';
  if (ids.includes('phone') || Boolean(user.phoneNumber)) return 'phone';
  return 'other';
}

export function isPhoneSessionRecent(
  user: FirebaseAuthUser | null | undefined,
  maxAgeMs: number = 4 * 60_000
): boolean {
  if (!user?.metadata?.lastSignInTime) return false;
  const lastSignInMs = Date.parse(user.metadata.lastSignInTime);
  if (!Number.isFinite(lastSignInMs)) return false;
  return Date.now() - lastSignInMs <= maxAgeMs;
}

export async function reauthenticateCurrentUser(password?: string): Promise<void> {
  const t = getTranslations();
  const user = auth?.currentUser;
  if (!user) {
    throw new Error(t.errors.noActiveSession);
  }
  syncOAuthProviderLocale(getActiveLanguage());
  const providerType = getAuthProviderType(user);
  if (providerType === 'password') {
    if (!user.email || !password) {
      throw new Error(t.errors.reauthPasswordRequired);
    }
    const credential = EmailAuthProvider.credential(user.email, password);
    await reauthenticateWithCredential(user, credential);
    return;
  }

  if (providerType === 'google' && googleProvider) {
    await reauthenticateWithPopup(user, googleProvider);
    return;
  }

  if (providerType === 'apple' && appleProvider) {
    await reauthenticateWithPopup(user, appleProvider);
  }
}

export async function changeAccountPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const t = getTranslations();
  const user = auth?.currentUser;
  if (!user) {
    throw new Error(t.errors.noActiveSession);
  }
  const providerType = getAuthProviderType(user);
  if (providerType !== 'password' || !user.email) {
    throw new Error(t.errors.authOperationNotAllowed);
  }
  await reauthenticateCurrentUser(currentPassword);
  await updatePassword(user, newPassword);
}

export interface AuthSessionSummary {
  uid: string;
  email: string | null;
  phoneNumber: string | null;
  emailVerified: boolean;
  isVerified: boolean;
  providerType: AuthProviderType;
  creationTime: string | null;
  lastSignInTime: string | null;
}

export function getAuthSessionSummary(user: FirebaseAuthUser | null): AuthSessionSummary | null {
  if (!user) return null;
  return {
    uid: user.uid,
    email: user.email,
    phoneNumber: user.phoneNumber,
    emailVerified: user.emailVerified,
    isVerified: isAccountVerified(user),
    providerType: getAuthProviderType(user),
    creationTime: user.metadata?.creationTime ?? null,
    lastSignInTime: user.metadata?.lastSignInTime ?? null,
  };
}

export async function deleteFirebaseAuthAccount(): Promise<void> {
  const t = getTranslations();
  const user = auth?.currentUser;
  if (!user) {
    throw new Error(t.errors.noActiveSession);
  }
  await deleteUser(user);
}
