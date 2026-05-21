import { Controller, Get, Param } from '@nestjs/common';
import { BalancesService } from './balances.service';

@Controller('balances')
export class BalancesController {
    constructor(
        private readonly balancesService: BalancesService
    ) {}

    @Get(':employeeId')
    async getBalances(@Param('employeeId') employeeId: string) {
        return this.balancesService.getEmployeeBalances(employeeId);
    }
}
