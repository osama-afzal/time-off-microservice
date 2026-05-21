import { BadRequestException, Injectable } from '@nestjs/common';

@Injectable()
export class HcmService {
    async validateAndDeductBalance(
        employeeId: string,
        locationId: string,
        days: number
    ) {
        const shouldFail = Math.random() < 0.2;

        await new Promise((resolve) => 
            setTimeout(resolve, 300),
        );

        if (shouldFail)
            throw new BadRequestException('HCM rejected request')

        return {
            success: true
        }
    }
}
