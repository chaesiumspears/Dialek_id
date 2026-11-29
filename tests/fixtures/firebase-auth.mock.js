const calls = [];
const GOOGLE_EMAIL = "e2e@example.test";
const EMAIL_PASSWORD = "kata-sandi-uji";
const PENDING_GOOGLE_CREDENTIAL = {
  providerId: "google.com",
  idToken: "pending-google-credential",
};

if (typeof window !== "undefined") {
  window.__firebaseMockCalls = calls;
}

function firebaseError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

export class GoogleAuthProvider {
  static credentialFromError(error) {
    return error.customData?.googleCredential || null;
  }
}

export const EmailAuthProvider = {
  credential(email, password) {
    return { email, password };
  },
};

export async function signInWithPopup() {
  calls.push({ method: "signInWithPopup" });
  const error = firebaseError(
    "auth/account-exists-with-different-credential",
    "Account already exists with a different credential."
  );
  error.customData = {
    email: GOOGLE_EMAIL,
    googleCredential: PENDING_GOOGLE_CREDENTIAL,
  };
  throw error;
}

export async function signInWithEmailAndPassword(auth, email, password) {
  calls.push({ method: "signInWithEmailAndPassword", email });
  if (password !== EMAIL_PASSWORD) {
    throw firebaseError("auth/wrong-password", "Wrong password.");
  }
  return { user: auth.currentUser };
}

export async function linkWithCredential(user, credential) {
  calls.push({
    method: "linkWithCredential",
    uid: user.uid,
    providerId: credential.providerId,
  });
  return { user };
}

export async function sendPasswordResetEmail(auth, email) {
  calls.push({ method: "sendPasswordResetEmail", email });
}

export async function createUserWithEmailAndPassword() {
  throw new Error("Tidak digunakan pada tes UI ini.");
}

export async function signInWithCustomToken(auth) {
  return { user: auth.currentUser };
}

export async function updateProfile() {}
export async function deleteUser() {}
export async function signOut() {}
export async function reauthenticateWithCredential() {}
export async function reauthenticateWithPopup() {}
export function onAuthStateChanged(auth, callback) {
  callback(auth.currentUser);
  return () => {};
}
