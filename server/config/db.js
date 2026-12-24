import dns from 'node:dns';
import mongoose from 'mongoose';
import { env, isMongoConfigured } from './env.js';

let lastDbError = null;

export async function connectDB() {
  if (!isMongoConfigured()) {
    lastDbError = 'MONGODB_URI is not configured in environment secrets.';
    return false;
  }

  try {
    if (env.mongoDnsServer) {
      dns.setServers([env.mongoDnsServer]);
    }
    mongoose.set('strictQuery', true);
    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 8000,
    });
    lastDbError = null;
    console.log('[db] Connected to MongoDB');
    return true;
  } catch (err) {
    lastDbError = err?.message || 'Unable to connect to MongoDB.';
    console.error('[db] Connection failed:', lastDbError);
    return false;
  }
}

export function getDbStatus() {
  if (!isMongoConfigured()) {
    return { status: 'unconfigured', connected: false, error: lastDbError };
  }
  const stateMap = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  const state = stateMap[mongoose.connection.readyState] || 'disconnected';
  return {
    status: state,
    connected: mongoose.connection.readyState === 1,
    error: state === 'connected' ? null : lastDbError,
  };
}
