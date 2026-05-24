import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  await prisma.$transaction(
    async (tx) => {
      for (const id of [1, 2, 3]) {
        await tx.service.upsert({
          where: { id },
          update: { name: `Service ${id}` },
          create: { id, name: `Service ${id}` }
        });

        await tx.serviceAllocationState.upsert({
          where: { serviceId: id },
          update: {},
          create: { serviceId: id, cursor: 0 }
        });
      }

      for (const id of [1, 2, 3, 4, 5, 6, 7, 8]) {
        await tx.provider.upsert({
          where: { id },
          update: {
            name: `Provider ${id}`,
            monthlyQuota: 10,
            remainingQuota: 10
          },
          create: {
            id,
            name: `Provider ${id}`,
            monthlyQuota: 10,
            remainingQuota: 10
          }
        });
      }
    },
    {
      maxWait: 30000,
      timeout: 60000
    }
  );
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
