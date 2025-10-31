import { Prisma, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
        datasources: {
          db: {
            url: process.env.DATABASE_DML_URL,
          },
        },
      });

async function withTenantContext<T>(
    tenantId: string, 
    handler: (tx: Prisma.TransactionClient) => Promise<T>
) {
  // ensure tenantId is a valid uuid/string as per DB type
  return prisma.$transaction(async (tx) => {
    // set tenant for this transaction only
    await tx.$executeRawUnsafe(`SET LOCAL app.tenant_id = '${tenantId}'`); 
    // check 'app.tenant_id' is set correctly
    // const val = await tx.$queryRawUnsafe(`SELECT current_setting('app.tenant_id', true) AS tenant`);
    // console.log("current tenant context: " + JSON.stringify(val, null, 2));
    // now run user handler using tx (transaction-scoped client)
    return handler(tx);
  }, { maxWait: 10000 }); // optional timeout / options
}

export const db = {
  tenant: (tenantId: string) => ({
    run: <T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) =>
      withTenantContext(tenantId, fn),
  }),
}

