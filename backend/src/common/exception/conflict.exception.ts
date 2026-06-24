import { HttpException } from './http.exception';
import { ErrorCode } from '../constants/error-code.constant';

export class ConflictException extends HttpException {
  constructor(message = 'Conflict', details?: unknown) {
    super(409, ErrorCode.CONFLICT, message, details);
  }
}
