/**
 * Validation utilities for banking operations
 */

/**
 * Validate UPI ID format
 * Pattern: name@provider (e.g., martha.doe@upi)
 */
export function isValidUPIID(upiId: string): boolean {
  const upiPattern = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9]+$/;
  return upiPattern.test(upiId);
}

/**
 * Validate account number format
 * Basic validation - can be enhanced based on requirements
 */
export function isValidAccountNumber(accountNumber: string): boolean {
  // Basic validation: non-empty, alphanumeric with dashes
  return /^[A-Z0-9-]+$/.test(accountNumber) && accountNumber.length >= 5;
}

/**
 * Validate payment address (UPI ID or account number)
 */
export function isValidPaymentAddress(address: string): boolean {
  return isValidUPIID(address) || isValidAccountNumber(address);
}

/**
 * Validate amount is positive
 */
export function isValidAmount(amount: number): boolean {
  return amount > 0 && isFinite(amount);
}

/**
 * Validate account type
 */
export function isValidAccountType(accountType: string): boolean {
  return ['checking', 'savings', 'credit_card'].includes(accountType);
}

/**
 * Validate transaction type
 */
export function isValidTransactionType(transactionType: string): boolean {
  return ['payment', 'transfer', 'deposit', 'withdrawal'].includes(transactionType);
}

/**
 * Detect payment type from address
 */
export function detectPaymentType(address: string): 'upi' | 'account' {
  if (isValidUPIID(address)) {
    return 'upi';
  }
  return 'account';
}


