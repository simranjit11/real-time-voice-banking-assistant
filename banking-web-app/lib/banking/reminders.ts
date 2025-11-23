/**
 * Business logic for payment reminders
 */

import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db/prisma';

export interface ReminderNotificationSettings {
    email?: boolean;
    sms?: boolean;
    push?: boolean;
}

export interface CreateReminderInput {
    scheduledDate: Date;
    amount: number;
    recipient: string;
    description?: string;
    beneficiaryId?: string;
    beneficiaryNickname?: string;
    accountId: string;
    reminderNotificationSettings?: ReminderNotificationSettings;
}

export interface UpdateReminderInput {
    scheduledDate?: Date;
    amount?: number;
    recipient?: string;
    description?: string;
    reminderNotificationSettings?: ReminderNotificationSettings;
    isCompleted?: boolean;
}

/**
 * Resolve beneficiary by ID or nickname
 */
export async function resolveBeneficiary(
    userId: string,
    beneficiaryId?: string,
    beneficiaryNickname?: string
) {
    if (beneficiaryId) {
        const beneficiary = await prisma.beneficiary.findFirst({
            where: {
                id: beneficiaryId,
                userId: userId,
            },
        });
        if (!beneficiary) {
            throw new Error('Beneficiary not found or does not belong to user');
        }
        return beneficiary;
    }

    if (beneficiaryNickname) {
        const beneficiary = await prisma.beneficiary.findFirst({
            where: {
                userId: userId,
                nickname: beneficiaryNickname,
            },
        });
        if (!beneficiary) {
            throw new Error('Beneficiary not found with the provided nickname');
        }
        return beneficiary;
    }

    return null;
}

/**
 * Validate account ownership
 */
export async function validateAccountOwnership(
    userId: string,
    accountId: string
) {
    const account = await prisma.account.findFirst({
        where: {
            id: accountId,
            userId: userId,
        },
    });

    if (!account) {
        throw new Error('Account not found or does not belong to user');
    }

    return account;
}

/**
 * Validate reminder ownership
 */
export async function validateReminderOwnership(
    userId: string,
    reminderId: string
) {
    const reminder = await prisma.paymentReminder.findFirst({
        where: {
            id: reminderId,
            userId: userId,
        },
    });

    if (!reminder) {
        throw new Error('Reminder not found or does not belong to user');
    }

    return reminder;
}

/**
 * Create a payment reminder
 */
export async function createReminder(
    userId: string,
    input: CreateReminderInput
) {
    // Validate scheduled date is in the future
    if (input.scheduledDate <= new Date()) {
        throw new Error('Scheduled date must be in the future');
    }

    // Validate amount is positive
    if (input.amount <= 0) {
        throw new Error('Amount must be positive');
    }

    // Validate account ownership
    await validateAccountOwnership(userId, input.accountId);

    // Resolve beneficiary if provided
    let beneficiaryId: string | undefined;
    if (input.beneficiaryId || input.beneficiaryNickname) {
        const beneficiary = await resolveBeneficiary(
            userId,
            input.beneficiaryId,
            input.beneficiaryNickname
        );
        if (beneficiary) {
            beneficiaryId = beneficiary.id;
        }
    }

    // Create reminder
    const reminder = await prisma.paymentReminder.create({
        data: {
            userId: userId,
            scheduledDate: input.scheduledDate,
            amount: input.amount,
            recipient: input.recipient,
            description: input.description,
            beneficiaryId: beneficiaryId,
            accountId: input.accountId,
            isCompleted: false,
            reminderNotificationSettings: input.reminderNotificationSettings
                ? (input.reminderNotificationSettings as Prisma.JsonObject)
                : null,
        },
        include: {
            beneficiary: true,
            account: true,
        },
    });

    return reminder;
}

/**
 * Get reminders with filtering
 */
export async function getReminders(
    userId: string,
    filters: {
        isCompleted?: boolean;
        scheduledDateFrom?: Date;
        scheduledDateTo?: Date;
    } = {}
) {
    const where: Prisma.PaymentReminderWhereInput = {
        userId: userId,
    };

    if (filters.isCompleted !== undefined) {
        where.isCompleted = filters.isCompleted;
    }

    if (filters.scheduledDateFrom || filters.scheduledDateTo) {
        where.scheduledDate = {};
        if (filters.scheduledDateFrom) {
            where.scheduledDate.gte = filters.scheduledDateFrom;
        }
        if (filters.scheduledDateTo) {
            where.scheduledDate.lte = filters.scheduledDateTo;
        }
    }

    const reminders = await prisma.paymentReminder.findMany({
        where,
        include: {
            beneficiary: true,
            account: true,
        },
        orderBy: {
            scheduledDate: 'asc',
        },
    });

    return reminders;
}

/**
 * Update a payment reminder
 */
export async function updateReminder(
    userId: string,
    reminderId: string,
    input: UpdateReminderInput
) {
    // Validate reminder ownership
    const existingReminder = await validateReminderOwnership(userId, reminderId);

    // If reminder is completed, prevent modification of key fields
    if (existingReminder.isCompleted) {
        if (
            input.scheduledDate !== undefined ||
            input.amount !== undefined ||
            input.recipient !== undefined
        ) {
            throw new Error(
                'Cannot modify scheduledDate, amount, or recipient for completed reminders'
            );
        }
    }

    // Validate scheduled date is in the future (unless marking as completed)
    if (
        input.scheduledDate !== undefined &&
        !input.isCompleted &&
        input.scheduledDate <= new Date()
    ) {
        throw new Error('Scheduled date must be in the future');
    }

    // Validate amount is positive
    if (input.amount !== undefined && input.amount <= 0) {
        throw new Error('Amount must be positive');
    }

    // Build update data
    const updateData: Prisma.PaymentReminderUpdateInput = {};

    if (input.scheduledDate !== undefined) {
        updateData.scheduledDate = input.scheduledDate;
    }
    if (input.amount !== undefined) {
        updateData.amount = input.amount;
    }
    if (input.recipient !== undefined) {
        updateData.recipient = input.recipient;
    }
    if (input.description !== undefined) {
        updateData.description = input.description;
    }
    if (input.reminderNotificationSettings !== undefined) {
        updateData.reminderNotificationSettings =
            input.reminderNotificationSettings as Prisma.JsonObject;
    }
    if (input.isCompleted !== undefined) {
        updateData.isCompleted = input.isCompleted;
    }

    // Update reminder
    const reminder = await prisma.paymentReminder.update({
        where: {
            id: reminderId,
        },
        data: updateData,
        include: {
            beneficiary: true,
            account: true,
        },
    });

    return reminder;
}

/**
 * Delete a payment reminder
 */
export async function deleteReminder(userId: string, reminderId: string) {
    // Validate reminder ownership
    await validateReminderOwnership(userId, reminderId);

    // Delete reminder
    await prisma.paymentReminder.delete({
        where: {
            id: reminderId,
        },
    });
}

