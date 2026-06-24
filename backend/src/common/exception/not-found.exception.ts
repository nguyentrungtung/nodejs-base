import { HttpException } from './http.exception';
import { ErrorCode } from '../constants/error-code.constant';

export class NotFoundException extends HttpException {
  constructor(message = 'Resource not found', details?: unknown) {
    super(404, ErrorCode.NOT_FOUND, message, details);
  }
}
