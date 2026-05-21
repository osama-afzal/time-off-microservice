import * as request from 'supertest';
import { cleanDatabase, createTestApp } from './setup';

describe('Time Off Requests', () => {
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
      },
      update: {
        availableDays: 10,
        reservedDays: 0,
      },
    });
  });

  afterEach(async () => {
    await app?.close?.();
  });

  it('creates request when balance is sufficient', async () => {
    const response = await request(app.getHttpServer())
      .post('/time-off-requests/create')
      .send({
        employeeId: 'emp-1',
        locationId: 'loc-1',
        daysRequested: 3,
        startDate: '2026-06-01',
        endDate: '2026-06-03',
      })
      .expect(201);

    expect(response.body.status).toBe('PENDING');

    const balance = await prismaService.balance.findFirst({
      where: {
        employeeId: 'emp-1',
      },
    });

    expect(balance.reservedDays).toBe(3);
  });

  it('rejects request when balance is insufficient', async () => {
    await request(app.getHttpServer())
      .post('/time-off-requests/create')
      .send({
        employeeId: 'emp-1',
        locationId: 'loc-1',
        daysRequested: 20,
        startDate: '2026-06-01',
        endDate: '2026-06-03',
      })
      .expect(400);

    const balance = await prismaService.balance.findFirst({
      where: {
        employeeId: 'emp-1',
      },
    });

    expect(balance.reservedDays).toBe(0);
  });

  it('approves request and deducts balance', async () => {
    const created = await request(app.getHttpServer())
      .post('/time-off-requests/create')
      .send({
        employeeId: 'emp-1',
        locationId: 'loc-1',
        daysRequested: 2,
        startDate: new Date(),
        endDate: new Date(),
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/time-off-requests/${created.body.id}/status`)
      .send({ status: 'APPROVED' })
      .expect(201);

    const updatedRequest = await prismaService.timeOffRequest.findUnique({
      where: { id: created.body.id },
    });

    const balance = await prismaService.balance.findUnique({
      where: {
        employeeId_locationId: {
          employeeId: 'emp-1',
          locationId: 'loc-1',
        },
      },
    });

    expect(updatedRequest.status).toBe('APPROVED');
    expect(balance.availableDays).toBe(8);
    expect(balance.reservedDays).toBe(0);
  });

  it('rejects request and releases reservation', async () => {
    const created = await prismaService.timeOffRequest.create({
      data: {
        employeeId: 'emp-1',
        locationId: 'loc-1',
        daysRequested: 2,
        startDate: new Date(),
        endDate: new Date(),
        status: 'PENDING',
      },
    });

    await prismaService.balance.updateMany({
      data: {
        reservedDays: 2,
      },
    });

    await request(app.getHttpServer())
      .post(`/time-off-requests/${created.id}/status`)
      .send({
        status: 'REJECTED',
      })
      .expect(201);

    const balance = await prismaService.balance.findFirst();

    expect(balance.availableDays).toBe(10);

    expect(balance.reservedDays).toBe(0);
  });
});
