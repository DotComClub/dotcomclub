import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const applicationTables = {
  sonyRegistrations: defineTable({
    name: v.string(),
    email: v.string(),
    phone: v.string(),
    department: v.string(),
    departmentOther: v.optional(v.string()),
    year: v.string(),
    registeredAt: v.number(),
  })
    .index("by_email", ["email"])
    .index("by_department", ["department"])
    .index("by_year", ["year"]),

  contact: defineTable({
    name: v.string(),
    email: v.string(),
    phone: v.string(),
    message: v.string(),
  })
    .index("by_name", ["name"])
    .index("by_email", ["email"]),

  newsletter: defineTable({
    email: v.string(),
    subscribedAt: v.number(),
    status: v.union(v.literal("active"), v.literal("unsubscribed")),
    source: v.optional(v.string()), // Track where they subscribed from
  })
    .index("by_email", ["email"])
    .index("by_status", ["status"])
    .index("by_subscribed", ["subscribedAt"]),

  polls: defineTable({
    question: v.string(),
    options: v.array(v.string()),
    isActive: v.boolean(),
    createdAt: v.number(),
    broadcastAt: v.optional(v.number()), // When poll was actually broadcasted to users
    endedAt: v.optional(v.number()),
  })
    .index("by_active", ["isActive"])
    .index("by_created", ["createdAt"]),

  pollResponses: defineTable({
    pollId: v.id("polls"),
    response: v.string(),
    timestamp: v.number(),
    userIdentifier: v.optional(v.string()), // IP or session ID
  })
    .index("by_poll", ["pollId"])
    .index("by_poll_response", ["pollId", "response"]),

  registeration: defineTable({
    email: v.string(),
    fullName: v.string(),
    uid: v.string(),
    contactNo: v.string(),
    department: v.string(),
    departmentOther: v.optional(v.string()),
    year: v.string(),
    team: v.string(),
    tshirtSize: v.string(),
    tshirtSizeOther: v.optional(v.string()),
    hearAboutDCC: v.string(),
    hearAboutDCCOther: v.optional(v.string()),
    imageUrl: v.optional(v.string()),
    paymentScreenshotUrl: v.optional(v.string()), // Payment confirmation screenshot
  })
    .index("by_email", ["email"])
    .index("by_uid", ["uid"])
    .index("by_team", ["team"])
    .index("by_member", ["fullName", "team"]),

  ewasteSubmissions: defineTable({
    // Basic participant info
    name: v.string(),
    email: v.string(),
    phone: v.string(),

    // Organization info (optional for individuals)
    participantType: v.union(
      v.literal("individual"),
      v.literal("organization")
    ),
    organizationName: v.optional(v.string()),
    organizationAddress: v.optional(v.string()),
    representativeName: v.optional(v.string()),

    // E-waste details
    wasteWeight: v.number(), // in kg
    wasteTypes: v.array(v.string()), // e.g., ["laptops", "phones", "cables"]
    additionalNotes: v.optional(v.string()),

    // Meta info
    submittedAt: v.number(),
    verificationStatus: v.union(
      v.literal("pending"),
      v.literal("verified"),
      v.literal("rejected")
    ),
    verifiedBy: v.optional(v.string()), // Admin who verified
    verifiedAt: v.optional(v.number()),
  })
    .index("by_email", ["email"])
    .index("by_phone", ["phone"])
    .index("by_type", ["participantType"])
    .index("by_organization", ["organizationName"])
    .index("by_verification", ["verificationStatus"])
    .index("by_weight", ["wasteWeight"])
    .index("by_submitted", ["submittedAt"]),

  clRegistrations: defineTable({
    // College information
    collegeName: v.string(),
    collegeAddress: v.string(),

    // Contingent Leader information
    clName: v.string(),
    clYear: v.string(),
    clContact: v.string(),
    clEmail: v.string(),
    clFeeReceiptUrl: v.string(), // Fee receipt or College ID
    clGovtIdUrl: v.string(), // Government ID

    // Assistant Contingent Leader information
    aclContact: v.string(),
    aclEmail: v.string(),
    aclFeeReceiptUrl: v.string(), // Fee receipt or College ID
    aclGovtIdUrl: v.string(), // Government ID

    // CL Meet attendance
    attendingClMeet: v.boolean(),

    // Meta info
    submittedAt: v.number(),
    verificationStatus: v.union(
      v.literal("pending"),
      v.literal("verified"),
      v.literal("rejected")
    ),
    verifiedBy: v.optional(v.string()),
    verifiedAt: v.optional(v.number()),
  })
    .index("by_email", ["clEmail"])
    .index("by_college", ["collegeName"])
    .index("by_contact", ["clContact"])
    .index("by_verification", ["verificationStatus"])
    .index("by_submitted", ["submittedAt"]),

  clFormSettings: defineTable({
    isOpen: v.boolean(),
    updatedAt: v.number(),
    updatedBy: v.optional(v.string()),
  }),

  esportsRegistrations: defineTable({
    game: v.string(),
    codeType: v.optional(v.string()), // "PRNC" | "CC"
    codeValue: v.optional(v.string()), // The PRNC or CC code
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    phone: v.optional(v.string()),
    ign: v.optional(v.string()),
    collegeId: v.optional(v.string()),
    collegeIdUrl: v.optional(v.string()),
    govtIdUrl: v.optional(v.string()),
    collegeName: v.optional(v.string()),
    playerTag: v.optional(v.string()),
    teamName: v.optional(v.string()),
    players: v.optional(v.array(v.object({
      name: v.string(),
      email: v.string(),
      ign: v.string(),
      collegeId: v.optional(v.string()),
      collegeIdUrl: v.optional(v.string()),
      govtIdUrl: v.optional(v.string()),
      number: v.string(),
      collegeName: v.string(),
    }))),
    paymentMethod: v.optional(v.string()),
    registrationFee: v.optional(v.string()),
    upiTransactionId: v.optional(v.string()),
    paymentScreenshotUrl: v.optional(v.string()),
    additionalPaymentInfo: v.optional(v.string()),
    declarationAccepted: v.optional(v.boolean()),
    submittedAt: v.number(),
    verificationStatus: v.union(
      v.literal("pending"),
      v.literal("verified"),
      v.literal("rejected")
    ),
  })
    .index("by_game", ["game"])
    .index("by_email", ["email"])
    .index("by_phone", ["phone"])
    .index("by_submitted", ["submittedAt"])
    .index("by_code_type_value", ["codeType", "codeValue"])
    .index("by_code_value", ["codeValue"]),

  esportsFormSettings: defineTable({
    game: v.string(),
    isOpen: v.boolean(),
    updatedAt: v.number(),
    updatedBy: v.optional(v.string()),
  }).index("by_game", ["game"]),

  eventFormSettings: defineTable({
    category: v.union(v.literal("cultural"), v.literal("technical")),
    event: v.string(),
    isOpen: v.boolean(),
    updatedAt: v.number(),
    updatedBy: v.optional(v.string()),
  })
    .index("by_category", ["category"])
    .index("by_category_event", ["category", "event"]),

  popups: defineTable({
    title: v.string(),
    description: v.string(),
    newsUrl: v.string(),
    badge: v.optional(v.string()),
    isActive: v.boolean(),
    autoHideDuration: v.optional(v.number()),
    showOnlyOnce: v.optional(v.boolean()),
    createdAt: v.optional(v.number()),
  }).index("by_active", ["isActive"]),

  culturalRegistrations: defineTable({
    event: v.string(),
    collegeName: v.string(),
    codeType: v.string(), // "PRNC" | "CC"
    codeValue: v.string(), // The PRNC or CC code
    teamName: v.optional(v.string()),
    entryFormat: v.optional(v.string()), // e.g. "Solo" | "Team"
    teamSize: v.optional(v.string()),

    // Primary participant or Team Leader details
    name: v.string(),
    email: v.string(),
    phone: v.string(),
    classYear: v.optional(v.string()),
    collegeIdUrl: v.optional(v.string()),
    govtIdUrl: v.optional(v.string()),

    // Full participant roster
    participants: v.optional(v.array(v.object({
      role: v.string(), // "TEAM LEADER" | "TEAM MEMBER" | "INDIVIDUAL"
      name: v.string(),
      phone: v.string(),
      email: v.string(),
      classYear: v.string(),
      collegeIdUrl: v.optional(v.string()),
      govtIdUrl: v.optional(v.string()),
    }))),

    // Payment details
    registrationFee: v.string(),
    paymentMethod: v.string(), // "UPI" | "Bank Transfer" | "Cash"
    upiTransactionId: v.optional(v.string()),
    paymentScreenshotUrl: v.optional(v.string()),
    additionalPaymentInfo: v.optional(v.string()),
    declarationAccepted: v.boolean(),

    submittedAt: v.number(),
    verificationStatus: v.union(
      v.literal("pending"),
      v.literal("verified"),
      v.literal("rejected")
    ),
  })
    .index("by_event", ["event"])
    .index("by_email", ["email"])
    .index("by_submitted", ["submittedAt"])
    .index("by_verification", ["verificationStatus"])
    .index("by_code_type_value", ["codeType", "codeValue"])
    .index("by_code_value", ["codeValue"]),

  technicalRegistrations: defineTable({
    event: v.string(),
    collegeName: v.string(),
    codeType: v.string(),
    codeValue: v.string(),
    teamName: v.optional(v.string()),
    entryFormat: v.optional(v.string()),
    teamSize: v.optional(v.string()),

    name: v.string(),
    email: v.string(),
    phone: v.string(),
    classYear: v.optional(v.string()),
    collegeIdUrl: v.optional(v.string()),
    govtIdUrl: v.optional(v.string()),

    participants: v.optional(v.array(v.object({
      role: v.string(),
      name: v.string(),
      phone: v.string(),
      email: v.string(),
      classYear: v.string(),
      collegeIdUrl: v.optional(v.string()),
      govtIdUrl: v.optional(v.string()),
    }))),

    registrationFee: v.string(),
    paymentMethod: v.string(),
    upiTransactionId: v.optional(v.string()),
    paymentScreenshotUrl: v.optional(v.string()),
    additionalPaymentInfo: v.optional(v.string()),
    declarationAccepted: v.boolean(),

    submittedAt: v.number(),
    verificationStatus: v.union(
      v.literal("pending"),
      v.literal("verified"),
      v.literal("rejected")
    ),
  })
    .index("by_event", ["event"])
    .index("by_email", ["email"])
    .index("by_submitted", ["submittedAt"])
    .index("by_verification", ["verificationStatus"])
    .index("by_code_type_value", ["codeType", "codeValue"])
    .index("by_code_value", ["codeValue"]),

  prncCodeCounters: defineTable({
    scope: v.string(),
    lastIssued: v.number(),
  }).index("by_scope", ["scope"]),

  registrationCodeClaims: defineTable({
    codeType: v.string(),
    codeValue: v.string(),
    registrationScope: v.optional(v.string()),
    teamName: v.optional(v.string()),
    participantName: v.optional(v.string()),
    createdAt: v.number(),
    claimedAt: v.optional(v.number()),
  }).index("by_code_value", ["codeValue"]),

  valorantTeamRegistrationArchives: defineTable({
    sourceRegistrationId: v.id("esportsRegistrations"),
    archivedAt: v.number(),
    original: v.object({
      game: v.string(),
      codeType: v.optional(v.string()),
      codeValue: v.optional(v.string()),
      name: v.optional(v.string()),
      email: v.optional(v.string()),
      phone: v.optional(v.string()),
      ign: v.optional(v.string()),
      collegeId: v.optional(v.string()),
      collegeIdUrl: v.optional(v.string()),
      govtIdUrl: v.optional(v.string()),
      collegeName: v.optional(v.string()),
      playerTag: v.optional(v.string()),
      teamName: v.optional(v.string()),
      players: v.array(v.object({
        name: v.string(),
        email: v.string(),
        ign: v.string(),
        collegeId: v.optional(v.string()),
        collegeIdUrl: v.optional(v.string()),
        govtIdUrl: v.optional(v.string()),
        number: v.string(),
        collegeName: v.string(),
      })),
      paymentMethod: v.optional(v.string()),
      registrationFee: v.optional(v.string()),
      upiTransactionId: v.optional(v.string()),
      paymentScreenshotUrl: v.optional(v.string()),
      additionalPaymentInfo: v.optional(v.string()),
      declarationAccepted: v.optional(v.boolean()),
      submittedAt: v.number(),
      verificationStatus: v.union(
        v.literal("pending"),
        v.literal("verified"),
        v.literal("rejected")
      ),
    }),
    migratedRegistrationIds: v.array(v.id("esportsRegistrations")),
  }).index("by_source_registration", ["sourceRegistrationId"]),
};

export default defineSchema({
  ...applicationTables,
});