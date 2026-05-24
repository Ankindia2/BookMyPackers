import { NextResponse } from "next/server";
import { createLeadWithAssignments } from "@/lib/allocation";
import { jsonError } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const lead = await createLeadWithAssignments({
      name: body.name,
      phoneNumber: body.phoneNumber,
      city: body.city,
      serviceId: Number(body.serviceId),
      description: body.description
    });

    return NextResponse.json({ lead }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
