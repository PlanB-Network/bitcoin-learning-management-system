import { z } from 'zod';

export const envConfigEndpointResultSchema = z.object({
  paymentsDisabled: z.boolean(),
  // null when the deployment takes no card payment (no Stripe key)
  stripePublicKey: z.string().nullable(),
});
