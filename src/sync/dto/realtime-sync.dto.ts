import { Type } from "class-transformer";
import { IsDate, IsInt, IsString } from "class-validator";

export class RealtimeSyncDto {
    @IsString()
    externalId!: string

    @IsString()
    employeeId!: string

    @IsString()
    locationId!: string

    @IsInt()
    availableDays!: number

    @Type(() => Date)
    @IsDate()
    eventTimestamp!: Date
}