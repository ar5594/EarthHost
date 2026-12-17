import { EventEmitter } from 'node:events';
import path from 'node:path';
import { Project } from './project.js';
import { AppError } from './util.js';

export class ProjectManager extends EventEmitter {
  constructor(configStore) {
    super();
    this.configStore = configStore;
    this.config = configStore.config;
    this.configDir = configStore.dir;
    this.logsDir = path.resolve(this.configDir, this.config.logs.directory);
    this.projects = new Map();
    this.autoStartTimers = new Set();
    this.shuttingDown = false;

    for (const definition of this.config.projects) {
      this._createProject(definition);
    }
  }

  _createProject(definition) {
    const project = new Project(definition, this._projectContext());

    project.on('state', (state) => this.emit('project', state));
    project.on('log', (line) => this.emit('log', { projectId: project.id, line }));
    project.on('alert', (alert) => this.emit('alert', alert));
    project.on('crash', (event) => this.emit('crash', event));
    this.projects.set(project.id, project);
    return project;
  }

  _projectContext() {
    return {
      configDir: this.configDir,
      logsDir: this.logsDir,
      tailLines: this.config.logs.tailLines,
      logSettings: {
        maxFileSizeMB: this.config.logs.maxFileSizeMB,
        maxFiles: this.config.logs.maxFiles,
        maxDays: this.config.logs.maxDays
      }
    };
  }

  list() {
    return Array.from(this.projects.values());
  }

  get(id) {
    const project = this.projects.get(id);
    if (!project) throw new AppError('المشروع غير موجود.', 404, 'NOT_FOUND');
    return project;
  }

  getStates() {
    return this.list().map((project) => project.state);
  }

  configSnapshot() {
    return this.configStore.snapshot();
  }

  async autoStart() {
    if (this.shuttingDown) return;
    const projects = this.list().filter((project) => project.definition.autoStart);
    projects.forEach((project, index) => {
      const timer = setTimeout(() => {
        this.autoStartTimers.delete(timer);
        if (this.shuttingDown) return;
        project.start('autoStart').catch((error) => {
          project.addLog('system', `تعذر التشغيل التلقائي: ${error.message}`);
        });
      }, 350 + index * 250);
      timer.unref?.();
      this.autoStartTimers.add(timer);
    });
  }

  async start(id) {
    return this.get(id).start('manual');
  }

  async stop(id) {
    return this.get(id).stop('manual');
  }

  async restart(id) {
    return this.get(id).restart('manual');
  }

  async actionAll(action) {
    const projects = this.list();
    if (action === 'start-all') {
      await Promise.allSettled(projects.map((project) => project.start('manual')));
    } else if (action === 'stop-all') {
      await Promise.allSettled(projects.map((project) => project.stop('manual')));
    } else if (action === 'restart-all') {
      await Promise.allSettled(projects.map((project) => project.restart('manual')));
    } else {
      throw new AppError('إجراء غير معروف.', 400, 'BAD_ACTION');
    }
    return this.getStates();
  }

  addProject(raw) {
    if (this.shuttingDown) throw new AppError('الخادم في طور الإغلاق.', 503, 'SHUTTING_DOWN');
    const definition = this.configStore.addProject(raw);
    this.config = this.configStore.config;
    const project = this._createProject(definition);
    this.emit('config', {
      config: this.configSnapshot(),
      projects: this.getStates()
    });
    this.emit('project', project.state);
    return project;
  }

  async updateProject(id, raw) {
    if (this.shuttingDown) throw new AppError('الخادم في طور الإغلاق.', 503, 'SHUTTING_DOWN');
    const project = this.get(id);
    // Validate the new data before stopping the project.
    const definition = this.configStore.normalizeProjectUpdate(id, raw);
    const wasActive =
      project.running ||
      project.status === 'stopping' ||
      Boolean(project.nextRestartAt) ||
      Boolean(project.restartTimer);

    await project.stop('edit');
    this.configStore.updateProject(id, definition);
    this.config = this.configStore.config;
    project.updateDefinition(definition, this._projectContext());

    this.emit('config', {
      config: this.configSnapshot(),
      projects: this.getStates()
    });

    if (wasActive) {
      await project.start('manual');
    }

    return project;
  }

  async deleteProject(id) {
    if (this.shuttingDown) throw new AppError('الخادم في طور الإغلاق.', 503, 'SHUTTING_DOWN');
    const project = this.get(id);
    await project.stop('delete');
    await project.writer.close();
    this.projects.delete(id);
    this.configStore.removeProject(id);
    this.config = this.configStore.config;
    project.removeAllListeners();
    this.emit('config', {
      config: this.configSnapshot(),
      projects: this.getStates()
    });
    return { id };
  }

  getProjectConfig(id) {
    return this.get(id).configSnapshot();
  }

  getLogs(id, limit = 1000) {
    return this.get(id).tail(limit);
  }

  clearLogs(id) {
    this.get(id).logs.clear();
  }

  async stopAll(reason = 'shutdown') {
    await Promise.allSettled(this.list().map((project) => project.stop(reason)));
    return this.getStates();
  }

  async close() {
    this.shuttingDown = true;
    for (const timer of this.autoStartTimers) clearTimeout(timer);
    this.autoStartTimers.clear();
    await this.stopAll('shutdown');
    await Promise.allSettled(this.list().map((project) => project.writer.close()));
  }
}
