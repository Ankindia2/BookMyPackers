export const PROVIDERS_PER_LEAD = 3;
export const MONTHLY_PROVIDER_QUOTA = 10;

type ServiceRule = {
  mandatory: number[];
  pool: number[];
};

export const SERVICE_RULES: Record<number, ServiceRule> = {
  1: {
    mandatory: [1],
    pool: [2, 3, 4]
  },
  2: {
    mandatory: [5],
    pool: [6, 7, 8]
  },
  3: {
    mandatory: [1, 4],
    pool: [2, 3, 5, 6, 7, 8]
  }
};

export function getServiceRule(serviceId: number) {
  return SERVICE_RULES[serviceId] ?? null;
}
