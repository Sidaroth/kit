export * from './sim';
export * from './spatial';
export * from './utils';

// Standalone browser imports have no Node globals. Keep diagnostics opt-in there.
const env = typeof process === 'undefined' ? 'production' : process.env?.NODE_ENV;

// Production and test environments don't need stderr/stdout to be cluttered with dev messages.
export const __DEV__ = env !== 'production' && env !== 'test';
