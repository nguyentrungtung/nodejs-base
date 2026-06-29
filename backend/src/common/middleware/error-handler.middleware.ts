import { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { HttpException } from '../exception/http.exception';
import { fail } from '../utils/response.util';
import { logger } from '../logger/logger';
import { ErrorCode } from '../constants/error-code.constant';

export function errorHandler(
  error: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const correlationId = req.correlationId;

  if (error instanceof multer.MulterError) {
    const message =
      error.code === 'LIMIT_FILE_SIZE'
        ? 'File size exceeds the maximum allowed limit'
        : `Upload error: ${error.message}`;
    res.status(422).json(fail(ErrorCode.UNPROCESSABLE_ENTITY, message, undefined, correlationId));
    return;
  }

  if (error instanceof HttpException) {
    logger.warn(
      { correlationId, statusCode: error.statusCode, code: error.errorCode, path: req.path },
      error.message
    );
    res.status(error.statusCode).json(
      fail(error.errorCode, error.message, error.details, correlationId)
    );
    return;
  }

  // Unknown error
  logger.error(
    { correlationId, path: req.path, stack: error.stack },
    'Unexpected error: ' + error.message
  );
  res.status(500).json(
    fail(ErrorCode.INTERNAL_ERROR, 'An unexpected error occurred', undefined, correlationId)
  );
}
