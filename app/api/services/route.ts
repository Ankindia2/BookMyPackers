import { NextResponse } from "next/server";
import { withDatabaseRetry } from "@/lib/db-retry";
import { jsonError } from "@/lib/http";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET() {
  try {
    const services = await withDatabaseRetry(() =>
      prisma.service.findMany({
        orderBy: { id: "asc" }
      })
    );

    return NextResponse.json({ services });
  } catch (error) {
    return jsonError(error);
  }
}
