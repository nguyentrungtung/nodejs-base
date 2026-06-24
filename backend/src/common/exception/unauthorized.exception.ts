import { HttpException } from './http.exception';
import { ErrorCode } from '../constants/error-code.constant';

export class UnauthorizedException extends HttpException {
  constructor(message = 'Unauthorized', details?: unknown) {
    super(401, ErrorCode.UNAUTHORIZED, message, details);
  }
}
