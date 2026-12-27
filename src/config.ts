try {
  // Node 22 reads .env itself; without one the defaults below apply.
  process.loadEnvFile?.('.env');
} catch {
  // No .env file.
}

function numberFrom(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

export const config = {
  port: numberFrom('PORT', 3021),
  /** How long the worker sleeps when no job is ready. */
  workerIdleMs: numberFrom('WORKER_IDLE_MS', 250),
  /** Simulated time each job takes. */
  jobLatencyMs: numberFrom('JOB_LATENCY_MS', 20),
};
