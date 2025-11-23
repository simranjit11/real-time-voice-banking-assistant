import { storeOTP } from '@/lib/otp-store';

/**
 * Generate 6-digit OTP code
 */
export function generateOTP(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

/**
 * Generate payment session ID
 * Format: payment_{transactionId}_{timestamp}
 */
export function generatePaymentSessionId(transactionId: string): string {
  const timestamp = Date.now();
  return `payment_${transactionId}_${timestamp}`;
}

/**
 * Store payment OTP
 * 
 * @param paymentSessionId - Payment session ID
 * @param otpCode - OTP code
 * @param ttlSeconds - Time to live in seconds (default: 5 minutes)
 */
export async function storePaymentOTP(
  paymentSessionId: string,
  otpCode: string,
  ttlSeconds: number = 300
): Promise<void> {
  await storeOTP(paymentSessionId, otpCode, ttlSeconds);
}


