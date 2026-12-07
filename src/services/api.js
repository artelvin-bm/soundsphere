import { browserAuth } from "./browserAuth.js";
import { browserProjects } from "./browserProjects.js";

export const api = { ...browserAuth, ...browserProjects };
