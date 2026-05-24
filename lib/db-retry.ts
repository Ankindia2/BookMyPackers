type MaybePrismaError = {
  code?: string;
  name?: string;
  message?: string;
};

function isTransientDatabaseError(error: unknown) {
  if (typeof error !== "object" || error === null) {
    return false;
  }

  const prismaError = error as MaybePrismaError;

  return (
    prismaError.code === "P1001" ||
    prismaError.code === "P2024" ||
    prismaError.name === "PrismaClientInitializationError" ||
    prismaError.message?.includes("Can't reach database server") === true ||
    prismaError.message?.includes("connection pool") === true
  );
}

export async function withDatabaseRetry<T>(
  operation: () => Promise<T>,
  retries = 5
) {
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (!isTransientDatabaseError(error) || attempt === retries) {
        throw error;
      }

      lastError = error;
      await new Promise((resolve) =>
        setTimeout(resolve, Math.min(250 * 2 ** attempt, 3000))
      );
    }
  }

  throw lastError;
}
