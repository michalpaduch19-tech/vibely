// Punkt wejścia konfiguracji Firebase SDK dla VibeSpace.
// Dane konfiguracyjne projektu Firebase (apiKey, projectId, firestoreDatabaseId, appId)
// znajdują się w pliku /firebase-applet-config.json w katalogu głównym projektu.
export {
  app,
  auth,
  db,
  storage,
  appCheck,
  googleProvider,
  firebaseConfig,
  isFirebaseConfigured,
  isAppCheckConfigured,
} from './services/firebase/client';
