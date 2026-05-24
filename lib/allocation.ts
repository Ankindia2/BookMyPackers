import { Prisma } from "@prisma/client";
import { AppError } from "./errors";
import { withDatabaseRetry } from "./db-retry";
import { prisma } from "./prisma";
import {
  MONTHLY_PROVIDER_QUOTA,
  PROVIDERS_PER_LEAD,
  getServiceRule
} from "./rules";

export type CreateLeadInput = {
  name: string;
  phoneNumber: string;
  city: string;
  serviceId: number;
  description: string;
};

type PrismaKnownError = {
  code: string;
  message?: string;
  meta?: {
    code?: unknown;
    message?: unknown;
    target?: unknown;
  };
};

function isPrismaKnownError(error: unknown): error is PrismaKnownError {
  return typeof error === "object" && error !== null && "code" in error;
}

function normalizeLeadInput(input: CreateLeadInput): CreateLeadInput {
  const normalized: CreateLeadInput = {
    name: String(input.name ?? "").trim(),
    phoneNumber: String(input.phoneNumber ?? "").replace(/[^\d+]/g, "").trim(),
    city: String(input.city ?? "").trim(),
    serviceId: Number(input.serviceId),
    description: String(input.description ?? "").trim()
  };

  if (!normalized.name || !normalized.phoneNumber || !normalized.city) {
    throw new AppError(400, "VALIDATION_ERROR", "Name, phone number, and city are required.");
  }

  if (!normalized.description) {
    throw new AppError(400, "VALIDATION_ERROR", "Description is required.");
  }

  if (!getServiceRule(normalized.serviceId)) {
    throw new AppError(400, "UNKNOWN_SERVICE", "Select a valid service.");
  }

  return normalized;
}

function isRetryableTransactionError(error: unknown) {
  if (!isPrismaKnownError(error)) {
    return false;
  }

  const message = `${error.message ?? ""} ${String(error.meta?.message ?? "")}`;
  const postgresCode = String(error.meta?.code ?? "");

  return (
    error.code === "P2034" ||
    error.code === "P2028" ||
    error.code === "P2024" ||
    (error.code === "P2010" && postgresCode === "40001") ||
    message.includes("could not serialize access") ||
    message.includes("Transaction not found") ||
    message.includes("Unable to start a transaction") ||
    message.includes("connection pool")
  );
}

function isDuplicateLeadError(error: unknown) {
  if (!isPrismaKnownError(error)) {
    return false;
  }

  const target = error.meta?.target;

  return (
    error.code === "P2002" &&
    Array.isArray(target) &&
    target.includes("phoneNumber") &&
    target.includes("serviceId")
  );
}

async function runWithTransactionRetry<T>(operation: () => Promise<T>) {
  let lastError: unknown;

  for (let attempt = 1; attempt <= 12; attempt += 1) {
    try {
      return await withDatabaseRetry(operation, 3);
    } catch (error) {
      if (isDuplicateLeadError(error)) {
        throw new AppError(
          409,
          "DUPLICATE_LEAD",
          "This phone number already created a lead for the selected service."
        );
      }

      if (!isRetryableTransactionError(error) || attempt === 12) {
        throw error;
      }

      lastError = error;
      await new Promise((resolve) =>
        setTimeout(resolve, Math.min(80 * 2 ** attempt, 1500) + Math.random() * 300)
      );
    }
  }

  throw lastError;
}

async function lockAllocationRows(tx: Prisma.TransactionClient, serviceId: number, providerIds: number[]) {
  await tx.serviceAllocationState.upsert({
    where: { serviceId },
    update: {},
    create: { serviceId, cursor: 0 }
  });

  await tx.$queryRawUnsafe(
    `SELECT "serviceId" FROM "ServiceAllocationState" WHERE "serviceId" = ${serviceId} FOR UPDATE`
  );

  if (providerIds.length > 0) {
    await tx.$queryRawUnsafe(
      `SELECT id FROM "Provider" WHERE id IN (${providerIds.join(",")}) ORDER BY id FOR UPDATE`
    );
  }
}

async function allocateProviderIds(tx: Prisma.TransactionClient, serviceId: number) {
  const rule = getServiceRule(serviceId);

  if (!rule) {
    throw new AppError(400, "UNKNOWN_SERVICE", "Select a valid service.");
  }

  const lockIds = Array.from(new Set([...rule.mandatory, ...rule.pool])).sort((a, b) => a - b);
  await lockAllocationRows(tx, serviceId, lockIds);

  const state = await tx.serviceAllocationState.findUniqueOrThrow({
    where: { serviceId }
  });
  const providers: { id: number; remainingQuota: number }[] = await tx.provider.findMany({
    where: { id: { in: lockIds } },
    select: { id: true, remainingQuota: true }
  });
  const providerById = new Map(providers.map((provider) => [provider.id, provider]));

  const selectedIds: number[] = [];

  for (const providerId of rule.mandatory) {
    const provider = providerById.get(providerId);
    if (provider && provider.remainingQuota > 0) {
      selectedIds.push(providerId);
    }
  }

  let cursor = rule.pool.length > 0 ? state.cursor % rule.pool.length : 0;
  let checked = 0;

  while (selectedIds.length < PROVIDERS_PER_LEAD && checked < rule.pool.length) {
    const providerId = rule.pool[(cursor + checked) % rule.pool.length];
    const provider = providerById.get(providerId);

    if (provider && provider.remainingQuota > 0 && !selectedIds.includes(providerId)) {
      selectedIds.push(providerId);
    }

    checked += 1;
  }

  if (rule.pool.length > 0) {
    cursor = (cursor + checked) % rule.pool.length;
    await tx.serviceAllocationState.update({
      where: { serviceId },
      data: { cursor }
    });
  }

  if (selectedIds.length !== PROVIDERS_PER_LEAD) {
    throw new AppError(
      409,
      "INSUFFICIENT_PROVIDER_QUOTA",
      "Not enough providers have remaining quota for this service."
    );
  }

  return selectedIds;
}

export async function createLeadWithAssignments(input: CreateLeadInput) {
  const normalized = normalizeLeadInput(input);

  return runWithTransactionRetry(async () =>
    prisma.$transaction(
      async (tx: Prisma.TransactionClient) => {
        const lead = await tx.lead.create({
          data: {
            name: normalized.name,
            phoneNumber: normalized.phoneNumber,
            city: normalized.city,
            serviceId: normalized.serviceId,
            description: normalized.description
          }
        });

        const providerIds = await allocateProviderIds(tx, normalized.serviceId);

        const quotaUpdate = await tx.provider.updateMany({
          where: {
            id: { in: providerIds },
            remainingQuota: { gt: 0 }
          },
          data: {
            remainingQuota: { decrement: 1 }
          }
        });

        if (quotaUpdate.count !== providerIds.length) {
          throw new AppError(
            409,
            "QUOTA_CHANGED",
            "Provider quota changed while assigning this lead. Please try again."
          );
        }

        await tx.leadAssignment.createMany({
          data: providerIds.map((providerId) => ({
            leadId: lead.id,
            providerId
          }))
        });

        return tx.lead.findUniqueOrThrow({
          where: { id: lead.id },
          include: {
            service: true,
            assignments: {
              orderBy: { providerId: "asc" },
              include: { provider: true }
            }
          }
        });
      },
      {
        isolationLevel: "Serializable",
        maxWait: 15000,
        timeout: 30000
      }
    )
  );
}

export async function resetProviderQuotasFromWebhook(eventId: string) {
  const cleanEventId = eventId?.trim();

  if (!cleanEventId) {
    throw new AppError(400, "VALIDATION_ERROR", "Webhook event id is required.");
  }

  return withDatabaseRetry(() =>
    prisma.$transaction(
      async (tx: Prisma.TransactionClient) => {
      const inserted = await tx.webhookEvent.createMany({
        data: {
          id: cleanEventId,
          type: "provider-quota-reset"
        },
        skipDuplicates: true
      });

      if (inserted.count === 0) {
        return {
          eventId: cleanEventId,
          status: "duplicate",
          quotasReset: false,
          providersUpdated: 0
        };
      }

      const updated = await tx.provider.updateMany({
        data: {
          monthlyQuota: MONTHLY_PROVIDER_QUOTA,
          remainingQuota: MONTHLY_PROVIDER_QUOTA
        }
      });

      return {
        eventId: cleanEventId,
        status: "processed",
        quotasReset: true,
        providersUpdated: updated.count
      };
      },
      {
        isolationLevel: "Serializable",
        maxWait: 15000,
        timeout: 30000
      }
    )
  );
}

export async function createConcurrentTestLeads(count = 10) {
  const batchId = Date.now();
  const jobs = Array.from({ length: count }, (_, index) =>
    createLeadWithAssignments({
      name: `Test Customer ${index + 1}`,
      phoneNumber: `900${batchId}${index}`,
      city: ["Mumbai", "Delhi", "Bengaluru"][index % 3],
      serviceId: (index % 3) + 1,
      description: `Concurrent test lead ${index + 1}`
    })
  );

  const settled = await Promise.allSettled(jobs);

  return {
    requested: count,
    created: settled.filter((result) => result.status === "fulfilled").length,
    failed: settled.filter((result) => result.status === "rejected").length,
    results: settled.map((result, index) => {
      if (result.status === "fulfilled") {
        return {
          index: index + 1,
          status: "created",
          leadId: result.value.id,
          service: result.value.service.name,
          providers: result.value.assignments.map(
            (assignment: { provider: { name: string } }) => assignment.provider.name
          )
        };
      }

      const reason = result.reason instanceof Error ? result.reason.message : "Unknown error";
      return {
        index: index + 1,
        status: "failed",
        reason
      };
    })
  };
}
