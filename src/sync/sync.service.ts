import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeSyncDto } from './dto/realtime-sync.dto';

@Injectable()
export class SyncService {
  constructor(private readonly prismaService: PrismaService) {}

  async processRealtimeSync(data: RealtimeSyncDto) {
    const eventTimestamp = new Date(data.eventTimestamp)
    try {
      await this.prismaService.syncEvent.create({
        data: {
          externalId: data.externalId,
          type: 'REALTIME',
          employeeId: data.employeeId,
          locationId: data.locationId,
          availableDays: data.availableDays,
          eventTimestamp: eventTimestamp,
        },
      });
    } catch (e: any) {
      if (e.code === 'P2002') {
        return { skipped: true };
      }
      throw e;
    }

    const balance = await this.prismaService.balance.findUnique({
      where: {
        employeeId_locationId: {
          employeeId: data.employeeId,
          locationId: data.locationId,
        },
      },
    });

    if (!balance) {
      return this.prismaService.balance.create({
        data: {
          employeeId: data.employeeId,
          locationId: data.locationId,
          availableDays: data.availableDays,
          lastSyncedAt: eventTimestamp,
        },
      });
    }

    if (balance.lastSyncedAt && eventTimestamp < balance.lastSyncedAt) {
      return {
        skipped: true,
        reason: 'Stale event',
      };
    }

    await this.prismaService.balance.update({
      where: {
        id: balance.id,
      },
      data: {
        availableDays: data.availableDays,
        lastSyncedAt: eventTimestamp,
      },
    });

    return {
      success: true,
    };
  }
}
