import { HttpException } from './http.exception';
import { ErrorCode } from '../constants/error-code.constant';

export class UnprocessableException extends HttpException {
  constructor(message = 'Unprocessable Entity', details?: unknown) {
    super(422, ErrorCode.UNPROCESSABLE_ENTITY, message, details);
  }
}
