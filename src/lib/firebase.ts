import { initializeApp } from "firebase/app";
import { addDoc, collection, getFirestore, serverTimestamp } from "firebase/firestore/lite";
import type { SignupInput } from "./signups";

// These values identify the project and are public by design. Access is controlled by firestore.rules.
export const app = initializeApp({
  projectId: "take2-company",
  appId: "1:1089125910887:web:71a2b00acdb80676ca07c2",
  storageBucket: "take2-company.firebasestorage.app",
  apiKey: "AIzaSyCe0maSs13YfQspAFTUcNmbGhnXhyBeSXk",
  authDomain: "take2-company.firebaseapp.com",
  messagingSenderId: "1089125910887",
});
export const db = getFirestore(app);

export async function submitSignup(value: SignupInput) {
  await addDoc(collection(db, "signups"), { ...value, createdAt: serverTimestamp() });
}
