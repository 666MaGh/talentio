import { APPLICANT_NAME_LIMIT, APPLICANT_EMAIL_LIMIT } from "@/lib/applicant-contact";
import { z } from "zod";
import { STAGE_VALUES } from "@/lib/stages";
import type { RegistrationResponseJSON } from "@simplewebauthn/server";

export const applicationSchema = z.object({
  name: z.string().min(1, "Name is required").max(APPLICANT_NAME_LIMIT),
  email: z.string().email("Invalid email address").max(APPLICANT_EMAIL_LIMIT),
  phone: z.string().trim().max(40).optional(),
  coverLetterText: z.string().trim().max(20_000).optional(),
});

export const moveStageSchema = z.object({
  stage: z.enum(STAGE_VALUES),
});

export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

/** Adding a passkey asks for the password again: it grants lasting access. */
export const passkeyOptionsSchema = z.object({
  password: z.string().min(1, "Password is required").max(200),
});

export const passkeyRegistrationSchema = z.object({
  // Only the shape is checked here; the WebAuthn verifier checks the content.
  response: z.custom<RegistrationResponseJSON>(
    (value) => typeof (value as { id?: unknown } | null)?.id === "string",
  ),
  name: z.string().trim().max(60).optional(),
});

export const signupSchema = z.object({
  email: z.string().email("Invalid email address").max(200),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(200),
  orgName: z
    .string()
    .trim()
    .min(2, "Organisation name must be at least 2 characters")
    .max(80, "Organisation name must be at most 80 characters"),
});

export const jobSchema = z.object({
  title: z.string().min(1, "Title is required").max(100),
  description: z.string().min(1, "Description is required").max(100_000, "Description must be at most 100,000 characters"),
  location: z.string().optional(),
  salaryRange: z.string().max(100).optional(),
  publishedAt: z.string().optional(),
  expiresAt: z.string().optional(),
  startDate: z.string().max(100).optional(),
});

/** One Requirement pill. Conditions are Requirements the Applicant answers. */
export const requirementSchema = z.object({
  text: z.string().trim().min(1, "Requirement text is required").max(200),
  kind: z.enum(["MUST", "NICE"]).default("MUST"),
  interpretation: z.string().trim().max(1_000).optional().default(""),
  isCondition: z.boolean().optional().default(false),
  conditionText: z.string().trim().max(200).optional(),
});

export const requirementsSchema = z
  .array(requirementSchema)
  .max(30, "A Job can have at most 30 requirements");

export const conditionAnswersSchema = z
  .array(
    z.object({
      requirementId: z.string().min(1).max(50),
      answer: z.boolean(),
    }),
  )
  .max(30);

export const applicationAnswersSchema = z
  .array(
    z.object({
      questionId: z.string().cuid(),
      optionIds: z.array(z.string().cuid()).min(1).max(10),
    }),
  )
  .max(20);

export type ApplicationInput = z.infer<typeof applicationSchema>;
export type MoveStageInput = z.infer<typeof moveStageSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type JobInput = z.infer<typeof jobSchema>;
export type RequirementInput = z.infer<typeof requirementSchema>;
