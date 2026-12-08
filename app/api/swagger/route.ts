import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";

/**
 * @swagger
 * /api/swagger:
 *   get:
 *     summary: OpenAPI spec
 *     tags:
 *       - Meta
 */
export async function GET() {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const spec = {
    openapi: "3.0.0",
    info: {
      title: "Spark-Hire AROE API",
      version: "1.0.0",
      description:
        "Automated Recruitment Orchestration Engine — applicants submit applications, the AI scores them, and recruiters move them across the Board.",
    },
    tags: [
      { name: "Applications", description: "Application ingestion and listing" },
      { name: "JobListings", description: "Job listing management" },
      { name: "Recruiter", description: "Protected recruiter dashboard endpoints" },
      { name: "Meta", description: "API meta endpoints" },
    ],
    components: {
      securitySchemes: {
        cookieAuth: {
          type: "apiKey",
          in: "cookie",
          name: "authjs.session-token",
        },
      },
    },
    paths: {
      "/api/candidates": {
        post: {
          summary: "Submit a new application",
          description:
            "Accepts a multipart form with name, email, CV (PDF or DOCX) and an optional phone number, cover letter (PDF/DOCX upload or typed text) and screening answers. Creates an Application in the New stage and triggers the evaluation pipeline asynchronously.",
          tags: ["Applications"],
          requestBody: {
            required: true,
            content: {
              "multipart/form-data": {
                schema: {
                  type: "object",
                  required: ["name", "email", "resume", "jobId"],
                  properties: {
                    name: { type: "string", example: "Jane Doe" },
                    email: {
                      type: "string",
                      format: "email",
                      example: "jane@example.com",
                    },
                    phone: {
                      type: "string",
                      description: "Optional phone number",
                    },
                    resume: {
                      type: "string",
                      format: "binary",
                      description: "CV as PDF or DOCX",
                    },
                    coverLetter: {
                      type: "string",
                      format: "binary",
                      description: "Optional cover letter as PDF or DOCX",
                    },
                    coverLetterText: {
                      type: "string",
                      description: "Optional cover letter typed in the form",
                    },
                    jobId: {
                      type: "string",
                      description: "The job this application is for",
                    },
                    answers: {
                      type: "string",
                      description: "JSON array of screening answers",
                    },
                  },
                },
              },
            },
          },
          responses: {
            "201": {
              description: "Application created — pipeline started",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      id: { type: "string" },
                      name: { type: "string" },
                      email: { type: "string" },
                      stage: { type: "string", enum: ["NEW"] },
                      statusPath: { type: "string" },
                    },
                  },
                },
              },
            },
            "400": { description: "Validation error or unsupported document" },
            "500": { description: "Internal server error" },
          },
        },
        get: {
          summary: "List applications (debug)",
          tags: ["Applications"],
          responses: {
            "200": {
              description: "Array of applications",
              content: {
                "application/json": {
                  schema: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        id: { type: "string" },
                        name: { type: "string" },
                        email: { type: "string" },
                        stage: {
                          type: "string",
                          enum: [
                            "NEW",
                            "INTERVIEW",
                            "OFFER",
                            "HIRED",
                            "REJECTED",
                          ],
                        },
                        appliedAt: { type: "string", format: "date-time" },
                        score: { type: "number", nullable: true },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      "/api/job-listings": {
        get: {
          summary: "List active job listings",
          tags: ["JobListings"],
          responses: {
            "200": {
              description: "Array of active job listings",
              content: {
                "application/json": {
                  schema: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        id: { type: "string" },
                        title: { type: "string" },
                        description: { type: "string" },
                        location: { type: "string", nullable: true },
                        isActive: { type: "boolean" },
                        createdAt: { type: "string", format: "date-time" },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        post: {
          summary: "Create a new job listing",
          tags: ["JobListings"],
          security: [{ cookieAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["title", "description"],
                  properties: {
                    title: { type: "string", example: "Senior Backend Engineer" },
                    description: { type: "string" },
                    location: { type: "string", example: "Remote" },
                  },
                },
              },
            },
          },
          responses: {
            "201": { description: "Job listing created" },
            "400": { description: "Validation error" },
            "401": { description: "Unauthorized" },
          },
        },
      },
      "/api/job-listings/{id}": {
        patch: {
          summary: "Toggle a job listing active/inactive",
          tags: ["JobListings"],
          security: [{ cookieAuth: [] }],
          parameters: [
            {
              in: "path",
              name: "id",
              required: true,
              schema: { type: "string" },
            },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["isActive"],
                  properties: { isActive: { type: "boolean" } },
                },
              },
            },
          },
          responses: {
            "200": { description: "Updated job listing" },
            "401": { description: "Unauthorized" },
          },
        },
        delete: {
          summary: "Delete a job listing",
          tags: ["JobListings"],
          security: [{ cookieAuth: [] }],
          parameters: [
            {
              in: "path",
              name: "id",
              required: true,
              schema: { type: "string" },
            },
          ],
          responses: {
            "200": { description: "Deleted successfully" },
            "401": { description: "Unauthorized" },
          },
        },
      },
      "/api/recruiter/queue": {
        get: {
          summary: "Get applications waiting for review",
          description:
            "Returns applications in the New stage. Sorted by AI score (desc) then by application date (asc). The score orders the list; it does not decide anything. Requires authentication.",
          tags: ["Recruiter"],
          security: [{ cookieAuth: [] }],
          responses: {
            "200": {
              description: "Applications in New",
              content: {
                "application/json": {
                  schema: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        id: { type: "string" },
                        name: { type: "string" },
                        email: { type: "string" },
                        resumePath: { type: "string" },
                        appliedAt: { type: "string", format: "date-time" },
                        stage: { type: "string", enum: ["NEW"] },
                        score: { type: "number", nullable: true },
                      },
                    },
                  },
                },
              },
            },
            "401": { description: "Unauthorized" },
          },
        },
      },
      "/api/recruiter/applications/{id}": {
        patch: {
          summary: "Move an application to a stage",
          description:
            "Moves one Application to a Board stage. Only a recruiter can do this; the AI never moves applications and no email is sent.",
          tags: ["Recruiter"],
          security: [{ cookieAuth: [] }],
          parameters: [
            {
              in: "path",
              name: "id",
              required: true,
              schema: { type: "string" },
              description: "Application ID",
            },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["stage"],
                  properties: {
                    stage: {
                      type: "string",
                      enum: [
                        "NEW",
                        "INTERVIEW",
                        "OFFER",
                        "HIRED",
                        "REJECTED",
                      ],
                    },
                  },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "Stage updated",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      id: { type: "string" },
                      stage: { type: "string" },
                    },
                  },
                },
              },
            },
            "400": { description: "Validation error" },
            "401": { description: "Unauthorized" },
            "404": { description: "Application not found" },
          },
        },
      },
    },
  };

  return NextResponse.json(spec);
}
