import {
  ArgumentsHost,
  Catch,
  ConflictException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { Prisma } from './generated/prisma/client.js';

// ✅ Prisma errors caused by the request (unknown id, duplicate value…) become
//    4xx responses instead of a 500. The message is generic on purpose: the
//    Prisma error text names tables and constraints. Anything not listed
//    falls through to Nest's default handling (500, logged).
const STATUS_BY_CODE: Record<string, () => HttpException> = {
  // unique constraint, e.g. an email that's already taken
  P2002: () => new ConflictException('A record with this value already exists'),
  // foreign key, e.g. deleting a record other records still point at
  P2003: () =>
    new ConflictException('This record is still referenced by other records'),
  // connect / update / delete of a record that doesn't exist
  P2018: () => new NotFoundException('A referenced record was not found'),
  P2025: () => new NotFoundException('A referenced record was not found'),
};

@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter extends BaseExceptionFilter {
  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const toHttp = STATUS_BY_CODE[exception.code];
    super.catch(toHttp ? toHttp() : exception, host);
  }
}
