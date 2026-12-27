import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Length, Matches } from 'class-validator';

/** Required text without control characters, one of which PostgreSQL cannot store. */
export function SingleLine(maxLength: number): PropertyDecorator {
  return applyDecorators(
    ApiProperty({ minLength: 1, maxLength }),
    Length(1, maxLength),
    Matches(/^\P{Cc}*$/u, {
      message: '$property must not contain control characters',
    }),
  );
}
