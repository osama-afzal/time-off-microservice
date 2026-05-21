import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRequestDto } from './dto/create-request.dto';
import { BalancesService } from '../balances/balances.service';
import { HcmService } from '../hcm/hcm.service';
import { RequestStatus } from '@prisma/client';

@Injectable()
export class RequestsService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly balancesService: BalancesService,
    private readonly hcmService: HcmService,
  ) {}

  async createRequest(data: CreateRequestDto) {
    if (data.idempotencyKey) {
      const existing = await this.prismaService.timeOffRequest.findUnique({
        where: {
          idempotencyKey: data.idempotencyKey,
        },
      });

      if (existing) {
        return existing;
      }
    }

    if (data.startDate > data.endDate)
      throw new BadRequestException('Start date must be before end date');

    return this.prismaService.$transaction(async (tx) => {
      const balance = await this.balancesService.findBalance(
        tx,
        data.employeeId,
        data.locationId,
      );

      if (!balance) throw new NotFoundException('Balance not found');

      const effectiveBalance =
        this.balancesService.getEffectiveBalance(balance);

      if (effectiveBalance < data.daysRequested)
        throw new BadRequestException('Insufficient balance');

      await this.balancesService.reserveBalance(
        tx,
        balance,
        data.daysRequested,
      );

      return tx.timeOffRequest.create({
        data: {
          employeeId: data.employeeId,
          locationId: data.locationId,
          daysRequested: data.daysRequested,
          startDate: data.startDate,
          endDate: data.endDate,
          status: 'PENDING',
        },
      });
    });
  }

  async updateStatus(id: string, status: RequestStatus) {
    const allowedStatuses = ['APPROVED', 'REJECTED'];

    if (!allowedStatuses.includes(status)) {
      throw new BadRequestException('Invalid status');
    }

    return this.prismaService.$transaction(async (tx) => {
      const request = await tx.timeOffRequest.findUnique({
        where: { id },
      });

      if (!request) throw new NotFoundException('Request not found');

      if (request.status !== 'PENDING')
        throw new BadRequestException('Request is not pending');

      const balance = await tx.balance.findUnique({
        where: {
          employeeId_locationId: {
            employeeId: request.employeeId,
            locationId: request.locationId,
          },
        },
      });

      if (!balance) throw new NotFoundException('Balance not found');

      await this.balancesService.releaseReservedBalance(
        tx,
        balance,
        request.daysRequested,
      );

      if (status === 'APPROVED') {
        await this.hcmService.validateAndDeductBalance(
          request.employeeId,
          request.locationId,
          request.daysRequested,
        );

        const updatedBalance = await tx.balance.findUnique({
          where: {
            employeeId_locationId: {
              employeeId: request.employeeId,
              locationId: request.locationId,
            },
          },
        });

        await this.balancesService.deductAvailableBalance(
          tx,
          updatedBalance!,
          request.daysRequested,
        );
      }

      return tx.timeOffRequest.update({
        where: { id },
        data: {
          status,
        },
      });
    });
  }
}
