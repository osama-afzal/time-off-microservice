import { Type } from "class-transformer";
import { IsDate, IsInt, IsOptional, IsPositive, IsString } from "class-validator";

export class CreateRequestDto {
    @IsString()
    employeeId!: string

    @IsString()
    locationId!: string

    @IsInt()
    @IsPositive()
    daysRequested: number = 0

    @Type(() => Date)
    @IsDate()
    startDate!: Date

    @Type(() => Date)
    @IsDate()
    endDate!: Date

    @IsOptional()
    @IsString()
    idempotencyKey?: string
}