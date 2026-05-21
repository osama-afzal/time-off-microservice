import { Body, Controller, Post } from '@nestjs/common';
import { RealtimeSyncDto } from './dto/realtime-sync.dto';
import { SyncService } from './sync.service';

@Controller('sync')
export class SyncController {
    constructor(
        private readonly syncService: SyncService
    ) {}
    
    @Post('batch')
    batch(@Body() data: RealtimeSyncDto[]) {
        return Promise.all(
            data.map((d) => 
                this.syncService.processRealtimeSync(d)
            )
        )
    }
}
