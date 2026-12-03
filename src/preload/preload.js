'use strict';

const { contextBridge, ipcRenderer } = require('electron');
const { splitAttachmentMarkers } = require('../shared/attachmentMarker');

contextBridge.exposeInMainWorld('jiraApi', {
  search: (payload) => ipcRenderer.invoke('jira:search', payload),
  getIssue: (payload) => ipcRenderer.invoke('jira:getIssue', payload),
  getTransitions: (payload) => ipcRenderer.invoke('jira:getTransitions', payload),
  transitionIssue: (payload) => ipcRenderer.invoke('jira:transitionIssue', payload),
  addComment: (payload) => ipcRenderer.invoke('jira:addComment', payload),
  addConfirmComment: (payload) => ipcRenderer.invoke('jira:addConfirmComment', payload),
  searchUsers: (payload) => ipcRenderer.invoke('jira:searchUsers', payload),
  openInBrowser: (webUrl) => ipcRenderer.invoke('jira:openInBrowser', webUrl),
  getSummary: (payload) => ipcRenderer.invoke('ai:getSummary', payload),
  renderMarkdown: (markdownText) => ipcRenderer.invoke('util:renderMarkdown', markdownText),
  chooseDownloadFolder: () => ipcRenderer.invoke('settings:chooseDownloadFolder'),
  chooseCommentAttachments: () => ipcRenderer.invoke('dialog:chooseCommentAttachments'),
  getDefaultAgyWorkDir: () => ipcRenderer.invoke('settings:getDefaultAgyWorkDir'),
  openPath: (filePath) => ipcRenderer.invoke('shell:openPath', filePath)
});

contextBridge.exposeInMainWorld('attachmentUtil', {
  splitAttachmentMarkers
});

contextBridge.exposeInMainWorld('memoApi', {
  createNote: (payload) => ipcRenderer.invoke('memo:create', payload),
  listNotes: (searchParams) => ipcRenderer.invoke('memo:list', searchParams),
  getNote: (id) => ipcRenderer.invoke('memo:get', id),
  updateNote: (id, data) => ipcRenderer.invoke('memo:update', { id, data }),
  deleteNote: (id) => ipcRenderer.invoke('memo:delete', id),
  summarizeNotes: (payload) => ipcRenderer.invoke('memo:summarize', payload),
  onOpenCreate: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('menu:open-memo-create', handler);
    return () => ipcRenderer.removeListener('menu:open-memo-create', handler);
  },
  onOpenList: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('menu:open-memo-list', handler);
    return () => ipcRenderer.removeListener('menu:open-memo-list', handler);
  },
  onExternalCreated: (callback) => {
    const handler = (_event, note) => callback(note);
    ipcRenderer.on('memo:external-created', handler);
    return () => ipcRenderer.removeListener('memo:external-created', handler);
  }
});

contextBridge.exposeInMainWorld('transferApi', {
  chooseFolder: () => ipcRenderer.invoke('transfer:chooseFolder'),
  chooseFile: () => ipcRenderer.invoke('transfer:chooseFile'),
  exportData: (payload) => ipcRenderer.invoke('transfer:export', payload),
  importData: (payload) => ipcRenderer.invoke('transfer:import', payload),
  onRequest: (callback) => {
    const handler = (_event, info) => callback(info);
    ipcRenderer.on('menu:data-transfer', handler);
    return () => ipcRenderer.removeListener('menu:data-transfer', handler);
  }
});

contextBridge.exposeInMainWorld('settingsApi', {
  getAll: () => ipcRenderer.invoke('settings:getAll'),
  save: (settingsObj) => ipcRenderer.invoke('settings:save', settingsObj)
});

contextBridge.exposeInMainWorld('appApi', {
  confirm: (options) => ipcRenderer.invoke('app:confirm', options)
});


