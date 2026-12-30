/** @jest-environment node */
const mockCreated: { options: Record<string, unknown>; handlers: Record<string, (error: Error) => void> }[] = [];

jest.mock('ioredis', () => ({
  __esModule: true,
  default: jest.fn((options: Record<string, unknown>) => {
    const handlers: Record<string, (error: Error) => void> = {};
    mockCreated.push({ options, handlers });
    return { on: (event: string, handler: (error: Error) => void) => (handlers[event] = handler) };
  }),
}));

function connect() {
  jest.resetModules();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('../get-redis-connection-lazy').default('redis.example', 6379);
  return mockCreated[mockCreated.length - 1];
}

afterEach(() => {
  delete process.env.REDIS_PASSWORD;
  jest.restoreAllMocks();
});

it('sends REDIS_PASSWORD, and none when it is empty', () => {
  process.env.REDIS_PASSWORD = 'secret-word';
  expect(connect().options.password).toBe('secret-word');
  process.env.REDIS_PASSWORD = '';
  expect(connect().options.password).toBeUndefined();
});

it('logs a refused password without showing it', () => {
  const print = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  const refused = Object.assign(new Error('WRONGPASS invalid password'), { command: { name: 'auth', args: ['secret-word'] } });
  connect().handlers.error(refused);
  expect(JSON.stringify(print.mock.calls)).toContain('WRONGPASS');
  expect(JSON.stringify(print.mock.calls)).not.toContain('secret-word');
});

it('keeps trying to reconnect, however long Redis is away', () => {
  jest.spyOn(console, 'log').mockImplementation(() => undefined);
  const retry = connect().options.retryStrategy as (times: number) => number | null;
  expect([1, 6, 1000].map(retry)).toEqual([500, 3000, 5000]);
});
