import { withDatabaseRetry } from "./db-retry";
import { prisma } from "./prisma";

export async function getDashboardData() {
  const providers = await withDatabaseRetry(() =>
    prisma.provider.findMany({
      orderBy: { id: "asc" },
      include: {
        _count: {
          select: { assignments: true }
        },
        assignments: {
          orderBy: { assignedAt: "desc" },
          include: {
            lead: {
              include: { service: true }
            }
          }
        }
      }
    })
  );

  return {
    generatedAt: new Date().toISOString(),
    providers: providers.map((provider) => ({
      id: provider.id,
      name: provider.name,
      monthlyQuota: provider.monthlyQuota,
      remainingQuota: provider.remainingQuota,
      leadsReceived: provider._count.assignments,
      leads: provider.assignments.map((assignment) => ({
        id: assignment.lead.id,
        assignedAt: assignment.assignedAt.toISOString(),
        customerName: assignment.lead.name,
        phoneNumber: assignment.lead.phoneNumber,
        city: assignment.lead.city,
        service: assignment.lead.service.name,
        description: assignment.lead.description
      }))
    }))
  };
}
