export type KernelErrorCode =
  | 'ENOENT'
  | 'EEXIST'
  | 'ENOTDIR'
  | 'EISDIR'
  | 'EACCES'
  | 'EINVAL'
  | 'ENOSPC';

export class KernelError extends Error {
  constructor(
    public readonly code: KernelErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'KernelError';
  }
}

export function isKernelError(error: unknown): error is KernelError {
  return error instanceof KernelError;
}

export function errorText(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error) return error;
  return 'Errore imprevisto.';
}
