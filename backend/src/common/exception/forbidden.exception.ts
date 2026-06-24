import { HttpException } from './http.exception';
import { ErrorCode } from '../constants/error-code.constant';

export class ForbiddenException extends HttpException {
  constructor(message = 'Forbidden', details?: unknown) {
    super(403, ErrorCode.FORBIDDEN, message, details);
  }
}
