import { prisma } from '@/lib/db/prisma';

/**
 * Beneficiary resolution for payment processing
 */

export interface BeneficiaryIdentifier {
  id?: string;
  nickname?: string;
}

/**
 * Resolve beneficiary by ID or nickname
 * 
 * @param userId - User ID
 * @param identifier - Beneficiary identifier (ID or nickname)
 * @returns Beneficiary or null if not found
 */
export async function resolveBeneficiary(
  userId: string,
  identifier: BeneficiaryIdentifier
) {
  if (identifier.id) {
    return await prisma.beneficiary.findFirst({
      where: {
        id: identifier.id,
        userId: userId, // Security: ensure beneficiary belongs to user
      },
    });
  }

  if (identifier.nickname) {
    return await prisma.beneficiary.findUnique({
      where: {
        userId_nickname: {
          userId: userId,
          nickname: identifier.nickname,
        },
      },
    });
  }

  return null;
}

/**
 * Get beneficiary payment details
 * 
 * @param beneficiaryId - Beneficiary ID
 * @returns Payment address and type
 */
export async function getBeneficiaryPaymentDetails(beneficiaryId: string) {
  const beneficiary = await prisma.beneficiary.findUnique({
    where: { id: beneficiaryId },
    select: {
      paymentAddress: true,
      paymentType: true,
    },
  });

  if (!beneficiary) {
    return null;
  }

  return {
    paymentAddress: beneficiary.paymentAddress,
    paymentType: beneficiary.paymentType,
  };
}


