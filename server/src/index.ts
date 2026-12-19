import { createApp } from './app.js';
import { logger } from './utils/logger.js';

const { app, config } = createApp();

app.listen(config.port, () => {
  logger.info('server.started', {
    port: config.port,
    persistenceMode: config.persistenceMode,
    sourceProvider: config.ai.sourceProvider,
    fastProvider: config.ai.fastProvider,
  });
});
