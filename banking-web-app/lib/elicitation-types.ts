/**
 * Elicitation Types and Utilities
 * ===============================
 * Type definitions and validation functions for elicitation system.
 */

/**
 * Field validation rules
 */
export interface FieldValidation {
  required?: boolean;
  min_value?: number;
  max_value?: number;
  min_length?: number;
  max_length?: number;
  pattern?: string;
}

/**
 * Elicitation field definition
 */
export interface ElicitationField {
  name: string;
  label: string;
  field_type: 'text' | 'otp' | 'number' | 'boolean' | 'select';
  placeholder?: string;
  help_text?: string;
  validation?: FieldValidation;
  options?: string[]; // For select fields
}

/**
 * Elicitation schema context (payment details, etc.)
 */
export interface ElicitationContext {
  amount?: number;
  payee?: string;
  from_account?: string;
  to_account?: string;
  description?: string;
  [key: string]: any;
}

/**
 * Elicitation schema
 */
export interface ElicitationSchema {
  elicitation_type: 'otp' | 'confirmation' | 'form' | 'supervisor_approval';
  fields?: ElicitationField[];
  context?: ElicitationContext;
  message?: string;
  timeout_seconds?: number;
}

/**
 * Elicitation request message
 */
export interface ElicitationRequest {
  type: 'elicitation';
  elicitation_id: string;
  tool_call_id: string;
  schema: ElicitationSchema;
  timestamp: string;
}

/**
 * Elicitation response message
 */
export interface ElicitationResponse {
  type: 'elicitation_response';
  elicitation_id: string;
  user_input: Record<string, any>;
  biometric_token?: string;
  timestamp: string;
}

/**
 * Elicitation cancellation message
 */
export interface ElicitationCancellation {
  type: 'elicitation_cancelled';
  elicitation_id: string;
  message?: string;
  timestamp: string;
}

/**
 * Elicitation expiration message
 */
export interface ElicitationExpiration {
  type: 'elicitation_expired';
  elicitation_id: string;
  message?: string;
  timestamp: string;
}

/**
 * Union type for all elicitation messages
 */
export type ElicitationMessage =
  | ElicitationRequest
  | ElicitationResponse
  | ElicitationCancellation
  | ElicitationExpiration;

/**
 * Type guard: Check if message is an elicitation request
 */
export function isElicitationRequest(
  message: ElicitationMessage
): message is ElicitationRequest {
  return message.type === 'elicitation';
}

/**
 * Type guard: Check if message is an elicitation cancellation
 */
export function isElicitationCancellation(
  message: ElicitationMessage
): message is ElicitationCancellation {
  return message.type === 'elicitation_cancelled';
}

/**
 * Type guard: Check if message is an elicitation expiration
 */
export function isElicitationExpiration(
  message: ElicitationMessage
): message is ElicitationExpiration {
  return message.type === 'elicitation_expired';
}

/**
 * Validate a field value against validation rules
 * @param value - The value to validate
 * @param validation - Optional validation rules
 * @returns Error message string if invalid, null if valid
 */
export function validateField(
  value: any,
  validation?: FieldValidation
): string | null {
  if (!validation) {
    return null;
  }

  // Check required
  if (validation.required) {
    if (value === null || value === undefined || value === '') {
      return 'This field is required';
    }
  }

  // Skip other validations if value is empty and not required
  if (value === null || value === undefined || value === '') {
    return null;
  }

  // Check min/max length for strings
  if (typeof value === 'string') {
    if (validation.min_length !== undefined && value.length < validation.min_length) {
      return `Minimum length is ${validation.min_length} characters`;
    }
    if (validation.max_length !== undefined && value.length > validation.max_length) {
      return `Maximum length is ${validation.max_length} characters`;
    }
  }

  // Check min/max value for numbers
  if (typeof value === 'number') {
    if (validation.min_value !== undefined && value < validation.min_value) {
      return `Minimum value is ${validation.min_value}`;
    }
    if (validation.max_value !== undefined && value > validation.max_value) {
      return `Maximum value is ${validation.max_value}`;
    }
  }

  // Check pattern for strings
  if (typeof value === 'string' && validation.pattern) {
    const regex = new RegExp(validation.pattern);
    if (!regex.test(value)) {
      return 'Invalid format';
    }
  }

  return null;
}

/**
 * Validate OTP code
 * @param otp - OTP code to validate
 * @returns true if valid, false otherwise
 */
export function validateOTP(otp: string): boolean {
  if (!otp || typeof otp !== 'string') {
    return false;
  }

  // OTP should be numeric and typically 4-8 digits
  const otpRegex = /^\d{4,8}$/;
  return otpRegex.test(otp.trim());
}

