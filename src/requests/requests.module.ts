import { Module } from '@nestjs/common';
import { RequestsController } from './requests.controller';
import { RequestsService } from './requests.service';
import { PrismaModule } from '../prisma/prisma.module';
import { BalancesModule } from '../balances/balances.module';
import { HcmModule } from '../hcm/hcm.module';

@Module({
  imports: [PrismaModule, BalancesModule, HcmModule],
  controllers: [RequestsController],
  providers: [RequestsService]
})
export class RequestsModule {}
