/**
 * An expected, client-facing error. Its code and message are safe to send
 * to the client in every environment, including production.
 */
export class AppError extends Error {
  override readonly name = 'AppError';

  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}
