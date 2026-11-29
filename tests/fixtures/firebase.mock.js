const penggunaUji = {
  uid: "e2e-chatbot-user",
  email: "e2e@example.test",
  displayName: "Pengguna E2E",
  async getIdToken() {
    return "e2e-local-token";
  },
};

export const auth = {
  currentUser: penggunaUji,
  async authStateReady() {},
};

export const googleProvider = {};
export const db = {};
export default {};
