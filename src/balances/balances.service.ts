import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client/extension';
import { Balance } from '@prisma/client';

@Injectable()
export class BalancesService {
  constructor(private readonly prismaService: PrismaService) {}

  async getEmployeeBalances(employeeId: string) {
    return this.prismaService.balance.findMany({
      where: { employeeId },
    });
  }

  getEffectiveBalance(balance: {
    availableDays: number;
    reservedDays: number;
  }) {
    return balance.availableDays - balance.reservedDays;
  }

  async findBalance(
    tx: Prisma.TransactionClient,
    employeeId: string,
    locationId: string,
  ) {
    return tx.balance.findUnique({
      select: {
        id: true,
        version: true,
        availableDays: true,
        reservedDays: true
      },
      where: {
        employeeId_locationId: {
          employeeId,
          locationId,
        },
      },
    });
  }

  async reserveBalance(
    tx: Prisma.TransactionClient,
    balance: Balance,
    days: number,
  ) {
    if (balance.availableDays < days) {
      throw new ConflictException('Insufficient balance');
    }

    const result = await tx.balance.updateMany({
      where: {
        id: balance.id,
        version: balance.version,
      },
      data: {
        reservedDays: {
          increment: days,
        },
        version: {
          increment: 1,
        },
      },
    });

    if (result.count === 0) {
      throw new ConflictException('Balance modified concurrently');
    }

    return result;
  }

  async releaseReservedBalance(
    tx: Prisma.TransactionClient,
    balance: Balance,
    days: number,
  ) {
    if (balance.reservedDays < days) {
      throw new ConflictException('Insufficient balance');
    }

    const result = await tx.balance.updateMany({
      where: {
        id: balance.id,
        version: balance.version,
      },
      data: {
        reservedDays: {
          decrement: days,
        },
        version: {
          increment: 1,
        },
      },
    });

    if (result.count === 0) {
      throw new ConflictException('Balance modified concurrently');
    }

    return result;
  }

  async deductAvailableBalance(
    tx: Prisma.TransactionClient,
    balance: Balance,
    days: number,
  ) {
    if (balance.availableDays < days) {
      throw new ConflictException('Insufficient balance');
    }

    const result = await tx.balance.updateMany({
      where: {
        id: balance.id,
        version: balance.version,
      },
      data: {
        availableDays: {
          decrement: days,
        },
        version: {
          increment: 1,
        },
      },
    });

    if (result.count === 0) {
      throw new ConflictException('Balance modified concurrently');
    }

    return result;
  }
}
