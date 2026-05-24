import { NextResponse } from "next/server";
import { resetProviderQuotasFromWebhook } from "@/lib/allocation";
import { jsonError } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const result = await resetProviderQuotasFromWebhook(body.eventId);

    return NextResponse.json(result);
  } catch (error) {
    return jsonError(error);
  }
}
