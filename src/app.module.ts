import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { BalancesModule } from './balances/balances.module';
import { RequestsModule } from './requests/requests.module';
import { HcmModule } from './hcm/hcm.module';
import { SyncModule } from './sync/sync.module';

@Module({
  imports: [PrismaModule, BalancesModule, RequestsModule, HcmModule, SyncModule],
})
export class AppModule {}
