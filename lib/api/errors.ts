/** An error whose message is safe to show to the user. `field` names the form input it belongs to; `details` lists several problems. */
export class ApiError extends Error {
  constructor(readonly status: number, message: string, readonly field?: string, readonly details?: string[]) {
    super(message);
  }
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Returns the id, or throws the same 404 as a missing row. */
export function requireId(value: unknown, what: string): string {
  if (typeof value !== "string" || !UUID.test(value)) throw new ApiError(404, `${what} not found.`);
  return value;
}
