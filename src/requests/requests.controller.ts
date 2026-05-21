import { Body, Controller, Param, Post } from '@nestjs/common';
import { RequestsService } from './requests.service';
import { CreateRequestDto } from './dto/create-request.dto';
import { RequestStatus } from '@prisma/client';

@Controller('time-off-requests')
export class RequestsController {
    constructor(
        private readonly requestsService: RequestsService
    ) {}

    @Post('create')
    create(@Body() data: CreateRequestDto) {
        return this.requestsService.createRequest(data);
    }

    @Post(':id/status')
    status(@Param('id') id: string, @Body('status') status: RequestStatus) {
        return this.requestsService.updateStatus(id, status);
    }
}
