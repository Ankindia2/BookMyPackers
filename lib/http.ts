import { NextResponse } from "next/server";
import { AppError } from "./errors";

type PrismaKnownError = {
  code: string;
};

function isPrismaKnownError(error: unknown): error is PrismaKnownError {
  return typeof error === "object" && error !== null && "code" in error;
}

export function jsonError(error: unknown) {
  if (error instanceof AppError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message
        }
      },
      { status: error.status }
    );
  }

  if (isPrismaKnownError(error)) {
    if (error.code === "P2002") {
      return NextResponse.json(
        {
          error: {
            code: "UNIQUE_CONSTRAINT",
            message: "A conflicting database record already exists."
          }
        },
        { status: 409 }
      );
    }

    if (error.code === "P2003") {
      return NextResponse.json(
        {
          error: {
            code: "FOREIGN_KEY_CONSTRAINT",
            message: "The referenced record does not exist."
          }
        },
        { status: 400 }
      );
    }
  }

  console.error(error);

  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "Something went wrong."
      }
    },
    { status: 500 }
  );
}
