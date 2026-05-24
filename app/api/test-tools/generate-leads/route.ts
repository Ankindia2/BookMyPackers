import { NextResponse } from "next/server";
import { createConcurrentTestLeads } from "@/lib/allocation";
import { jsonError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  try {
    return NextResponse.json(await createConcurrentTestLeads(10));
  } catch (error) {
    return jsonError(error);
  }
}
