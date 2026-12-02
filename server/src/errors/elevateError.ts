export function elevateError(error: unknown): never {
    console.error('Error:', error);
    throw error;
}
