import { createApp } from './app';
import { systemClock } from './clock';
import { config } from './config';
import { createLogger } from './logger';
import { createSystem } from './system';

const log = createLogger(systemClock);
const system = createSystem(systemClock, log, { latencyMs: config.jobLatencyMs });

// This morning's orders. The first customer uploaded a photo from their phone.
system.orders.create('maya.osei@example.test', ['ph_2093', 'ph_2091']);
system.orders.create('tom.reyes@example.test', ['ph_2092']);
system.orders.create('li.wen@example.test', ['ph_2094', 'ph_2095']);

system.worker.start(config.workerIdleMs);
createApp(system, log).listen(config.port, '127.0.0.1', () => {
  log('api', `Fernhill Prints orders API on http://127.0.0.1:${config.port}`);
});
