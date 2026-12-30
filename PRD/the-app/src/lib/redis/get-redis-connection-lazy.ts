import IORedis, { Redis } from 'ioredis';

let redisConnection: Redis | null = null;

export default function getRedisConnectionLazy(
  redisHost: string,
  redisPort: number
): Redis {
  if (!redisConnection) {
    redisConnection = new IORedis({
      host: redisHost,
      port: redisPort,
      password: process.env.REDIS_PASSWORD || undefined, // a local Redis may have none
      lazyConnect: true, // Only connect when a command is issued
      maxRetriesPerRequest: null,
      // Never gives up: a connection that stopped trying would stay dead until the program restarts.
      retryStrategy(times: number) {
        const delay = Math.min(times * 500, 5000);
        console.log('/get-redis-connection-lazy.ts: retrying in ' + delay + 'ms');
        return delay;
      },
    });

    // Attach an error listener to prevent unhandled exceptions. Only the message: the error object of a refused sign-in
    // carries the password.
    redisConnection.on('error', error => {
      console.error('Redis Error:', error.message || error.name);
    });
  }

  return redisConnection;
}
