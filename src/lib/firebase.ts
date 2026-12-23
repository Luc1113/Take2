import { initializeApp } from "firebase/app";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore/lite";
import { API_KEY, EMULATOR, PROJECT } from "./firestoreRest";

// Only the admin loads this. Public pages use firestoreRest.ts.
export const app = initializeApp({
  projectId: PROJECT,
  appId: "1:1089125910887:web:71a2b00acdb80676ca07c2",
  storageBucket: "take2-company.firebasestorage.app",
  apiKey: API_KEY,
  authDomain: "take2-company.firebaseapp.com",
  messagingSenderId: "1089125910887",
});
export const db = getFirestore(app);
if (EMULATOR) connectFirestoreEmulator(db, "127.0.0.1", 8181);
