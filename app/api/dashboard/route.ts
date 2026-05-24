import { NextResponse } from "next/server";
import { getDashboardData } from "@/lib/dashboard";
import { jsonError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await getDashboardData());
  } catch (error) {
    return jsonError(error);
  }
}
