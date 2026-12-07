import { initialData } from "../data/initialData.js";
import { hashPassword } from "../utils/storage.js";

const dataKey = "soundsphere_browser_demo_v1";
export const sessionKey = "soundsphere_browser_demo_user";
const legacyKey = "soundsphere_mvp_data";

function getStoredValue(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    throw new Error("Allow browser storage to use the SoundSphere demo.");
  }
}

function setStoredValue(key, value) {
  try {
    if (value === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, value);
    }
  } catch {
    throw new Error("SoundSphere could not save data in this browser. Check available storage and try again.");
  }
}

function parseData(value) {
  const data = JSON.parse(value);
  if (!Array.isArray(data?.users) || !Array.isArray(data?.projects)) {
    throw new Error("Invalid SoundSphere data.");
  }
  return data;
}

function migrateData(data) {
  return {
    users: data.users.map(({ password, ...user }) => ({
      ...user,
      email: user.email.trim().toLowerCase(),
      passwordHash: user.passwordHash || hashPassword(password),
    })),
    projects: data.projects.map((project) => ({
      ...project,
      files: project.files || [],
      tasks: project.tasks || [],
      collaborators: [],
    })),
  };
}

export function readData() {
  const saved = getStoredValue(dataKey);
  if (saved !== null) {
    try {
      return parseData(saved);
    } catch {
      throw new Error("SoundSphere could not read the data saved in this browser.");
    }
  }

  const legacy = getStoredValue(legacyKey);
  if (legacy !== null) {
    try {
      return migrateData(parseData(legacy));
    } catch {
      // Invalid legacy data cannot be imported.
    }
  }
  return migrateData(initialData);
}

export function updateData(change) {
  const update = () => {
    const data = readData();
    const result = change(data);
    setStoredValue(dataKey, JSON.stringify(data));
    return result;
  };

  if (navigator.locks) {
    return navigator.locks.request(dataKey, update);
  }
  return Promise.resolve().then(update);
}

export function newId() {
  return crypto.randomUUID();
}

export function publicUser({ id, name, email }) {
  return { id, name, email };
}

export function setCurrentUser(id) {
  setStoredValue(sessionKey, id === null ? null : JSON.stringify(id));
}

export function getCurrentUser() {
  try {
    const userId = JSON.parse(getStoredValue(sessionKey));
    if (userId === null) return null;
    const user = readData().users.find((record) => record.id === userId);
    return user ? publicUser(user) : null;
  } catch {
    return null;
  }
}

export function requireCurrentUser() {
  const user = getCurrentUser();
  if (!user) throw new Error("Log in to continue.");
  return user;
}
