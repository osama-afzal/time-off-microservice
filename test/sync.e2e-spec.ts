import * as request from 'supertest';
import { cleanDatabase, createTestApp } from './setup';

describe('Sync Events', () => {
  let app;
  let prismaService;

  beforeEach(async () => {
    const setup = await createTestApp();

    app = setup.app;
    prismaService = setup.prismaService;

    await cleanDatabase(prismaService);

    await prismaService.balance.upsert({
      where: {
        employeeId_locationId: {
          employeeId: 'emp-1',
          locationId: 'loc-1',
        },
      },
      create: {
        employeeId: 'emp-1',
        locationId: 'loc-1',
        availableDays: 10,
        lastSyncedAt: new Date('2026-06-10T00:00:00Z'),
      },
      update: {
        availableDays: 10,
        reservedDays: 0,
        lastSyncedAt: new Date('2026-06-10T00:00:00Z'),
      },
    });
  });

  afterEach(async () => {
    await app?.close?.();
  });

  it('ignores duplicate sync events', async () => {
    const payload = {
      externalId: 'event-1',
      employeeId: 'emp-1',
      locationId: 'loc-1',
      availableDays: 15,
      eventTimestamp: new Date().toISOString(),
    };

    await request(app.getHttpServer())
      .post('/sync/batch')
      .send([payload, payload])
      .expect(201);

    const events = await prismaService.syncEvent.findMany();

    expect(events).toHaveLength(1);
    expect(events[0].externalId).toBe('event-1');
  });

  it('ignores stale sync events', async () => {
    await request(app.getHttpServer())
      .post('/sync/batch')
      .send([
        {
          externalId: 'old-event',
          employeeId: 'emp-1',
          locationId: 'loc-1',
          availableDays: 5,
          eventTimestamp: '2026-06-01T00:00:00Z',
        },
      ]);

    const events = await prismaService.syncEvent.findMany();
    expect(events).toHaveLength(1);
    expect(events[0].externalId).toBe('old-event');

    const balance = await prismaService.balance.findFirst();

    expect(balance.availableDays).toBe(10);
  });

  it('applies only newest sync event when events arrive out of order', async () => {
    const oldEvent = {
      externalId: 'event-old',
      employeeId: 'emp-1',
      locationId: 'loc-1',
      availableDays: 5,
      eventTimestamp: '2026-06-01T00:00:00Z',
    };

    const newEvent = {
      externalId: 'event-new',
      employeeId: 'emp-1',
      locationId: 'loc-1',
      availableDays: 20,
      eventTimestamp: '2026-06-20T00:00:00Z',
    };

    await request(app.getHttpServer())
      .post('/sync/batch')
      .send([oldEvent, newEvent])
      .expect(201);

    const balance = await prismaService.balance.findFirst();

    expect(balance.availableDays).toBe(20);
    expect(new Date(balance.lastSyncedAt).getTime()).toBe(
      new Date(newEvent.eventTimestamp).getTime(),
    );
  });
});
