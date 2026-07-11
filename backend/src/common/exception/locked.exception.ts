import { HttpException } from './http.exception';
import { ErrorCode } from '../constants/error-code.constant';

export class LockedException extends HttpException {
  constructor(message = 'Account is temporarily locked', details?: unknown) {
    super(423, ErrorCode.ACCOUNT_LOCKED, message, details);
  }
}
