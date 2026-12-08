import type { Express } from 'express';

export function createBackendApp(options?: { mountNotFound?: boolean }): Promise<Express>;
export default createBackendApp;
