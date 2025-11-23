import { prisma } from '@/lib/db/prisma';
import { resolveBeneficiary, getBeneficiaryPaymentDetails } from './beneficiaries';
import { isValidPaymentAddress, detectPaymentType, isValidAmount } from './validators';
import { generateOTP, generatePaymentSessionId, storePaymentOTP } from './payment-otp';
import { verifyOTP } from '@/lib/otp-store';

export interface PaymentInitiationOptions {
  beneficiaryId?: string;
  beneficiaryNickname?: string;
  paymentAddress?: string;
  toAccount?: string; // For internal transfers
}

export interface PaymentInitiationResult {
  transaction: any;
  paymentSessionId: string;
  otpCode: string;
}

/**
 * Generate reference number
 * Format: TXN-{YYYYMMDD}-{6 random uppercase alphanumeric}
 */
function generateReferenceNumber(): string {
  const date = new Date();
  const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `TXN-${dateStr}-${random}`;
}

/**
 * Initiate a payment
 * 
 * @param userId - User ID
 * @param fromAccount - Source account ID or account number
 * @param options - Payment options (beneficiary, payment address, or toAccount)
 * @param amount - Payment amount
 * @param description - Payment description
 * @returns Transaction, payment session ID, and OTP code
 */
export async function initiatePayment(
  userId: string,
  fromAccount: string, // Can be account ID or account number
  options: PaymentInitiationOptions,
  amount: number,
  description?: string
): Promise<PaymentInitiationResult> {
  // Validate amount
  if (!isValidAmount(amount)) {
    throw new Error('Amount must be positive');
  }

  // Verify source account belongs to user (try ID first, then account number)
  const sourceAccount = await prisma.account.findFirst({
    where: {
      OR: [
        { id: fromAccount },
        { accountNumber: fromAccount },
      ],
      userId: userId,
      status: 'active',
    },
  });

  if (!sourceAccount) {
    throw new Error('Source account not found or inactive');
  }

  // Check sufficient balance (for checking/savings) or available credit (for credit cards)
  const balance = Number(sourceAccount.balance);
  if (sourceAccount.accountType === 'credit_card') {
    const creditLimit = sourceAccount.creditLimit ? Number(sourceAccount.creditLimit) : 0;
    const availableCredit = creditLimit - balance;
    if (amount > availableCredit) {
      throw new Error('Insufficient available credit');
    }
  } else {
    if (amount > balance) {
      throw new Error('Insufficient funds');
    }
  }

  // Resolve payment destination
  let paymentAddress: string | null = null;
  let paymentType: string | null = null;
  let beneficiaryId: string | null = null;
  let transactionType: 'payment' | 'transfer' = 'transfer';
  let isInternal = false;
  let destinationAccountId: string | null = null;

  // Priority: beneficiaryId > beneficiaryNickname > paymentAddress > toAccount
  if (options.beneficiaryId || options.beneficiaryNickname) {
    const beneficiary = await resolveBeneficiary(userId, {
      id: options.beneficiaryId,
      nickname: options.beneficiaryNickname,
    });

    if (!beneficiary) {
      throw new Error('Beneficiary not found');
    }

    beneficiaryId = beneficiary.id;
    paymentAddress = beneficiary.paymentAddress;
    paymentType = beneficiary.paymentType;
    transactionType = 'payment';
  } else if (options.paymentAddress) {
    if (!isValidPaymentAddress(options.paymentAddress)) {
      throw new Error('Invalid payment address format');
    }
    paymentAddress = options.paymentAddress;
    paymentType = detectPaymentType(options.paymentAddress);
    transactionType = 'transfer';
  } else if (options.toAccount) {
    // Check if toAccount belongs to user (internal transfer)
    const destAccount = await prisma.account.findFirst({
      where: {
        accountNumber: options.toAccount,
        userId: userId,
      },
    });

    if (destAccount) {
      // Internal transfer
      isInternal = true;
      destinationAccountId = destAccount.id;
      paymentAddress = options.toAccount;
      paymentType = 'account';
      transactionType = 'transfer';
    } else {
      // External transfer
      if (!isValidPaymentAddress(options.toAccount)) {
        throw new Error('Invalid account number format');
      }
      paymentAddress = options.toAccount;
      paymentType = detectPaymentType(options.toAccount);
      transactionType = 'transfer';
    }
  } else {
    throw new Error('Payment destination required (beneficiaryId, beneficiaryNickname, paymentAddress, or toAccount)');
  }

  // Create pending transaction
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes from now

  const transaction = await prisma.transaction.create({
    data: {
      userId: userId,
      accountId: sourceAccount.id,
      transactionType: transactionType,
      amount: amount,
      currency: 'USD',
      fromAccount: sourceAccount.accountNumber,
      toAccount: paymentAddress,
      beneficiaryId: beneficiaryId,
      description: description || null,
      status: 'pending',
      expiresAt: expiresAt,
    },
  });

  // Generate OTP and payment session ID
  const otpCode = generateOTP();
  const paymentSessionId = generatePaymentSessionId(transaction.id);

  // Store OTP in Redis (5-minute TTL)
  await storePaymentOTP(paymentSessionId, otpCode, 300);

  // Update transaction with payment session ID
  const updatedTransaction = await prisma.transaction.update({
    where: { id: transaction.id },
    data: { paymentSessionId: paymentSessionId },
    include: {
      account: {
        select: {
          accountNumber: true,
          accountType: true,
        },
      },
    },
  });

  return {
    transaction: {
      id: updatedTransaction.id,
      status: updatedTransaction.status,
      amount: Number(updatedTransaction.amount),
      fromAccount: updatedTransaction.fromAccount,
      toAccount: updatedTransaction.toAccount,
      description: updatedTransaction.description,
      expiresAt: updatedTransaction.expiresAt?.toISOString(),
      createdAt: updatedTransaction.createdAt.toISOString(),
    },
    paymentSessionId,
    otpCode,
  };
}

/**
 * Confirm a payment with OTP
 * 
 * @param userId - User ID
 * @param paymentSessionId - Payment session ID
 * @param otpCode - OTP code
 * @returns Completed transaction
 */
export async function confirmPayment(
  userId: string,
  paymentSessionId: string,
  otpCode: string
) {
  // Validate OTP format
  if (!/^\d{6}$/.test(otpCode)) {
    throw new Error('Invalid OTP format. Must be 6-digit numeric code');
  }

  // Verify OTP
  const isValid = await verifyOTP(paymentSessionId, otpCode);
  if (!isValid) {
    throw new Error('Invalid or expired OTP');
  }

  // Retrieve pending transaction
  const transaction = await prisma.transaction.findFirst({
    where: {
      paymentSessionId: paymentSessionId,
      userId: userId,
      status: 'pending',
    },
    include: {
      account: true,
      beneficiary: {
        select: {
          nickname: true,
          fullName: true,
        },
      },
    },
  });

  if (!transaction) {
    throw new Error('Payment session not found or already processed');
  }

  // Validate transaction hasn't expired
  if (transaction.expiresAt && transaction.expiresAt < new Date()) {
    throw new Error('Transaction has expired');
  }

  // Re-check sufficient balance
  const sourceAccount = transaction.account;
  const amount = Number(transaction.amount);
  const balance = Number(sourceAccount.balance);

  if (sourceAccount.accountType === 'credit_card') {
    const creditLimit = sourceAccount.creditLimit ? Number(sourceAccount.creditLimit) : 0;
    const availableCredit = creditLimit - balance;
    if (amount > availableCredit) {
      throw new Error('Insufficient available credit');
    }
  } else {
    if (amount > balance) {
      throw new Error('Insufficient funds');
    }
  }

  // Determine if internal transfer (check if toAccount belongs to user)
  let isInternal = false;
  let destinationAccountId: string | null = null;

  if (transaction.toAccount) {
    const destAccount = await prisma.account.findFirst({
      where: {
        accountNumber: transaction.toAccount,
        userId: userId,
      },
    });

    if (destAccount) {
      isInternal = true;
      destinationAccountId = destAccount.id;
    }
  }

  // Complete transaction atomically
  const completedTransaction = await prisma.$transaction(async (tx) => {
    // Update source account balance (debit)
    await tx.account.update({
      where: { id: sourceAccount.id },
      data: {
        balance: {
          decrement: amount,
        },
      },
    });

    // Update destination account balance (credit) if internal transfer
    if (isInternal && destinationAccountId) {
      await tx.account.update({
        where: { id: destinationAccountId },
        data: {
          balance: {
            increment: amount,
          },
        },
      });
    }

    // Generate unique reference number
    let referenceNumber = generateReferenceNumber();
    let isUnique = false;
    let attempts = 0;
    while (!isUnique && attempts < 10) {
      const existing = await tx.transaction.findUnique({
        where: { referenceNumber },
      });
      if (!existing) {
        isUnique = true;
      } else {
        referenceNumber = generateReferenceNumber();
        attempts++;
      }
    }

    // Update transaction status
    const updated = await tx.transaction.update({
      where: { id: transaction.id },
      data: {
        status: 'completed',
        referenceNumber: referenceNumber,
        completedAt: new Date(),
      },
      include: {
        beneficiary: {
          select: {
            nickname: true,
            fullName: true,
          },
        },
      },
    });

    return updated;
  });

  return {
    transaction: {
      id: completedTransaction.id,
      status: completedTransaction.status,
      amount: Number(completedTransaction.amount),
      fromAccount: completedTransaction.fromAccount,
      toAccount: completedTransaction.toAccount,
      referenceNumber: completedTransaction.referenceNumber,
      completedAt: completedTransaction.completedAt?.toISOString(),
      beneficiary: completedTransaction.beneficiary
        ? {
            nickname: completedTransaction.beneficiary.nickname,
            fullName: completedTransaction.beneficiary.fullName,
          }
        : null,
    },
  };
}
