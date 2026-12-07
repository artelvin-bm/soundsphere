import { newId, publicUser, readData, requireCurrentUser, updateData } from "./browserStorage.js";
import { deleteAudio, deleteProjectAudio, listProjectAudio, saveAudio } from "./browserAudio.js";

const taskStatuses = ["To Do", "In Progress", "Done"];
const acceptedAudioTypes = {
  mp3: "audio/mpeg",
  wav: "audio/wav",
  flac: "audio/flac",
};

function isProjectMember(project, userId) {
  return project.ownerId === userId || project.collaborators.some((member) => member.userId === userId);
}

function findProject(data, projectId, user) {
  const project = data.projects.find((item) => item.id === projectId);
  if (!project || !isProjectMember(project, user.id)) {
    throw new Error("Project not found.");
  }
  return project;
}

function findOwnedProject(data, projectId, user) {
  const project = findProject(data, projectId, user);
  if (project.ownerId !== user.id) {
    throw new Error("Only the project owner can make this change.");
  }
  return project;
}

function findTask(project, taskId) {
  const task = project.tasks.find((item) => item.id === taskId);
  if (!task) throw new Error("Task not found.");
  return task;
}

function requiredTitle(title, kind) {
  const value = title.trim();
  if (!value) throw new Error(`${kind} title is required.`);
  return value;
}

function fileStorageLock(projectId, operation) {
  if (!navigator.locks) return operation();
  return navigator.locks.request(`soundsphere-demo-audio-${projectId}`, operation);
}

async function cleanUpDeletedProjectAudio(projectId) {
  if (typeof indexedDB === "undefined") return;

  try {
    await deleteProjectAudio(projectId);
    await updateData((data) => {
      data.pendingAudioCleanup = (data.pendingAudioCleanup || []).filter((id) => id !== projectId);
      if (data.pendingAudioCleanup.length === 0) delete data.pendingAudioCleanup;
    });
  } catch {
    // Leave the ID queued so project loading can retry the cleanup.
  }
}

async function projectFiles(project) {
  try {
    const audio = await listProjectAudio(project.id);
    audio.sort((first, second) => second.createdAt - first.createdAt);
    return [...audio, ...project.files];
  } catch {
    // Projects and tasks remain accessible if this browser blocks IndexedDB.
    return project.files;
  }
}

export const browserProjects = {
  async getProjects(ownerId) {
    const user = requireCurrentUser();
    if (ownerId !== user.id) throw new Error("Sign in again to see your projects.");

    const data = readData();
    for (const projectId of data.pendingAudioCleanup || []) {
      fileStorageLock(projectId, () => cleanUpDeletedProjectAudio(projectId)).catch(() => {});
    }
    const projects = data.projects.filter((project) => isProjectMember(project, user.id));
    return Promise.all(projects.map(async (project) => {
      const owner = data.users.find((person) => person.id === project.ownerId);
      return {
        id: project.id,
        ownerId: project.ownerId,
        ownerName: owner?.name,
        ownerEmail: owner?.email,
        title: project.title,
        description: project.description,
        status: project.status,
        userRole: project.ownerId === user.id ? "Owner" : "Collaborator",
        files: await projectFiles(project),
        tasks: project.tasks,
      };
    }));
  },

  async createProject(ownerId, title, description = "") {
    return updateData((data) => {
      const user = requireCurrentUser();
      if (ownerId !== user.id) throw new Error("Sign in again to create a project.");

      const project = {
        id: newId(),
        ownerId,
        title: requiredTitle(title, "Project"),
        description: description.trim(),
        status: "In Progress",
        collaborators: [],
        files: [],
        tasks: [],
      };
      data.projects.unshift(project);
      return project;
    });
  },

  async updateProject(projectId, title, description = "") {
    return updateData((data) => {
      const project = findOwnedProject(data, projectId, requireCurrentUser());
      project.title = requiredTitle(title, "Project");
      project.description = description.trim();
      return project;
    });
  },

  async deleteProject(projectId) {
    return fileStorageLock(projectId, async () => {
      const user = requireCurrentUser();
      await updateData((data) => {
        findOwnedProject(data, projectId, user);
        data.projects = data.projects.filter((project) => project.id !== projectId);
        data.pendingAudioCleanup = [...(data.pendingAudioCleanup || []), projectId];
      });
      await cleanUpDeletedProjectAudio(projectId);
    });
  },

  async addFile(projectId, file, label) {
    return fileStorageLock(projectId, async () => {
      const user = requireCurrentUser();
      findProject(readData(), projectId, user);
      if (!file) throw new Error("Audio file is required.");
      const extension = file.name.split(".").at(-1).toLowerCase();
      const type = Object.hasOwn(acceptedAudioTypes, extension) && acceptedAudioTypes[extension];
      if (!type || !file.name.toLowerCase().endsWith(`.${extension}`)) {
        throw new Error("Only MP3, WAV, and FLAC files are allowed.");
      }
      if (file.size === 0) throw new Error("Choose an audio file that contains data.");
      if (file.size > 50 * 1024 * 1024) throw new Error("Audio files must be 50 MB or smaller.");

      const createdAt = Date.now();
      const metadata = {
        id: newId(),
        projectId,
        name: file.name,
        label: label || "Audio Version",
        size: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
        type,
        date: new Date(createdAt).toISOString().slice(0, 10),
        createdAt,
        isLocalAudio: true,
      };
      await saveAudio(metadata, file.slice(0, file.size, type));

      try {
        findProject(readData(), projectId, user);
      } catch (error) {
        await deleteAudio(projectId, metadata.id);
        throw error;
      }

      return metadata;
    });
  },

  async deleteFile(projectId, fileId) {
    return fileStorageLock(projectId, async () => {
      const user = requireCurrentUser();
      const project = findProject(readData(), projectId, user);

      if (project.files.some((file) => file.id === fileId)) {
        return updateData((data) => {
          const latest = findProject(data, projectId, user);
          latest.files = latest.files.filter((file) => file.id !== fileId);
        });
      }

      if (!(await deleteAudio(projectId, fileId))) throw new Error("Audio file not found.");
    });
  },

  async addTask(projectId, title, assignee) {
    return updateData((data) => {
      const project = findProject(data, projectId, requireCurrentUser());
      const task = {
        id: newId(),
        title: requiredTitle(title, "Task"),
        assignee: assignee || "Unassigned",
        status: "To Do",
      };
      project.tasks.push(task);
      return task;
    });
  },

  async deleteTask(projectId, taskId) {
    return updateData((data) => {
      const project = findProject(data, projectId, requireCurrentUser());
      findTask(project, taskId);
      project.tasks = project.tasks.filter((task) => task.id !== taskId);
    });
  },

  async updateTask(projectId, taskId, title, assignee, status) {
    return updateData((data) => {
      const project = findProject(data, projectId, requireCurrentUser());
      const task = findTask(project, taskId);
      if (!taskStatuses.includes(status)) throw new Error("Invalid task status.");
      task.title = requiredTitle(title, "Task");
      task.assignee = assignee || "Unassigned";
      task.status = status;
      return task;
    });
  },

  async toggleTask(projectId, taskId) {
    return updateData((data) => {
      const project = findProject(data, projectId, requireCurrentUser());
      const task = findTask(project, taskId);
      task.status = task.status === "Done" ? "In Progress" : "Done";
      return task;
    });
  },

  async searchUsers(query) {
    const user = requireCurrentUser();
    const term = query.trim().toLowerCase();
    if (!term) return [];

    return readData().users
      .filter((candidate) => candidate.id !== user.id &&
        (candidate.name.toLowerCase().includes(term) || candidate.email.toLowerCase().includes(term)))
      .sort((first, second) => first.name.localeCompare(second.name))
      .slice(0, 10)
      .map(publicUser);
  },

  async getCollaborators(projectId) {
    const data = readData();
    const project = findProject(data, projectId, requireCurrentUser());
    return project.collaborators.flatMap((member) => {
      const user = data.users.find((user) => user.id === member.userId);
      return user ? [{ ...member, name: user.name, email: user.email }] : [];
    }).sort((first, second) => first.name.localeCompare(second.name));
  },

  async addCollaborator(projectId, userId) {
    return updateData((data) => {
      const project = findOwnedProject(data, projectId, requireCurrentUser());
      if (project.ownerId === userId) throw new Error("The project owner is already a member.");

      const user = data.users.find((candidate) => candidate.id === userId);
      if (!user) throw new Error("User not found.");
      if (project.collaborators.some((member) => member.userId === userId)) {
        throw new Error("User is already a collaborator on this project.");
      }

      const member = { id: newId(), projectId, userId, role: "Collaborator" };
      project.collaborators.push(member);
      return { ...member, name: user.name, email: user.email };
    });
  },

  async removeCollaborator(projectId, userId) {
    return updateData((data) => {
      const project = findOwnedProject(data, projectId, requireCurrentUser());
      if (!project.collaborators.some((member) => member.userId === userId)) {
        throw new Error("Collaborator not found.");
      }
      project.collaborators = project.collaborators.filter((member) => member.userId !== userId);
    });
  },
};
