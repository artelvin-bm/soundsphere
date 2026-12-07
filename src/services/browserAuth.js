import {
  getCurrentUser,
  newId,
  publicUser,
  readData,
  sessionKey,
  setCurrentUser,
  updateData,
} from "./browserStorage.js";
import { hashPassword } from "../utils/storage.js";

const textEncoder = new TextEncoder();

async function derivePassword(password, salt) {
  const key = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const hash = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 210000 },
    key,
    256
  );
  return btoa(String.fromCharCode(...new Uint8Array(hash)));
}

async function passwordRecord(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return {
    passwordSalt: btoa(String.fromCharCode(...salt)),
    passwordHash: await derivePassword(password, salt),
  };
}

function beginSession(user) {
  setCurrentUser(user.id);
  return publicUser(user);
}

export const browserAuth = {
  getCurrentUser,
  sessionKey,

  logout() {
    setCurrentUser(null);
  },

  async login(email, password) {
    const address = email.trim().toLowerCase();
    const user = readData().users.find((record) => record.email === address);
    if (!user) throw new Error("Invalid email or password.");

    const candidate = user.passwordSalt
      ? await derivePassword(password, Uint8Array.from(atob(user.passwordSalt), (char) => char.charCodeAt(0)))
      : hashPassword(password);
    if (candidate !== user.passwordHash) {
      throw new Error("Invalid email or password.");
    }

    if (!user.passwordSalt) {
      const credentials = await passwordRecord(password);
      await updateData((data) => {
        const record = data.users.find((entry) => entry.id === user.id);
        if (record?.passwordHash === candidate && !record.passwordSalt) {
          Object.assign(record, credentials);
        }
      });
    }

    return beginSession(user);
  },

  async register(name, email, password) {
    const displayName = name.trim();
    const address = email.trim().toLowerCase();
    if (!displayName || !address || password.length < 6) {
      throw new Error("Enter a name, email, and a password of at least 6 characters.");
    }

    const user = {
      id: newId(),
      name: displayName,
      email: address,
      ...(await passwordRecord(password)),
    };
    await updateData((data) => {
      if (data.users.some((record) => record.email === address)) {
        throw new Error("That email is already registered in this browser.");
      }
      data.users.push(user);
    });
    return beginSession(user);
  },
};
