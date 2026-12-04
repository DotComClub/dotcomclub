import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

const COUNTER_SCOPE = "all-events";
const FIRST_PRNC_NUMBER = 1001;
const PRNC_CODE_PATTERN = /^PRNC-(\d+)$/i;

async function codeValueIsInUse(
  ctx: MutationCtx,
  codeValue: string,
  exceptReservationId?: Id<"registrationCodeClaims">,
  registrationScope?: string
) {
  const [cultural, technical, esports, claims] = await Promise.all([
    ctx.db
      .query("culturalRegistrations")
      .withIndex("by_code_value", (q) => q.eq("codeValue", codeValue))
      .collect(),
    ctx.db
      .query("technicalRegistrations")
      .withIndex("by_code_value", (q) => q.eq("codeValue", codeValue))
      .collect(),
    ctx.db
      .query("esportsRegistrations")
      .withIndex("by_code_value", (q) => q.eq("codeValue", codeValue))
      .collect(),
    ctx.db
      .query("registrationCodeClaims")
      .withIndex("by_code_value", (q) => q.eq("codeValue", codeValue))
      .collect(),
  ]);

  const registrations = [
    ...cultural.map((registration) => ({
      codeType: registration.codeType,
      registrationScope: registration.event,
    })),
    ...technical.map((registration) => ({
      codeType: registration.codeType,
      registrationScope: registration.event,
    })),
    ...esports.map((registration) => ({
      codeType: registration.codeType,
      registrationScope: registration.game,
    })),
  ];

  if (registrationScope === undefined) {
    return registrations.length > 0 || claims.length > 0;
  }

  const registrationInUse = registrations.some(
    (registration) =>
      registration.codeType !== "CC" ||
      registration.registrationScope === registrationScope
  );
  const claimInUse = claims.some((claim) => {
    if (claim._id === exceptReservationId) return false;
    if (claim.codeType !== "CC") return true;
    if (claim.registrationScope !== undefined) {
      return claim.registrationScope === registrationScope;
    }

    // Legacy CC claims have no scope; a matching registration supplies it.
    return registrations.length === 0;
  });

  return registrationInUse || claimInUse;
}

export async function reservePrncCode(ctx: MutationCtx) {
  const counter = await ctx.db
    .query("prncCodeCounters")
    .withIndex("by_scope", (q) => q.eq("scope", COUNTER_SCOPE))
    .unique();

  let nextNumber: number;
  if (counter) {
    nextNumber = counter.lastIssued + 1;
  } else {
    const [cultural, technical, esports] = await Promise.all([
      ctx.db
        .query("culturalRegistrations")
        .withIndex("by_code_type_value", (q) => q.eq("codeType", "PRNC"))
        .collect(),
      ctx.db
        .query("technicalRegistrations")
        .withIndex("by_code_type_value", (q) => q.eq("codeType", "PRNC"))
        .collect(),
      ctx.db
        .query("esportsRegistrations")
        .withIndex("by_code_type_value", (q) => q.eq("codeType", "PRNC"))
        .collect(),
    ]);

    const lastIssued = [...cultural, ...technical, ...esports].reduce(
      (highest, registration) => {
        const match = PRNC_CODE_PATTERN.exec(registration.codeValue ?? "");
        return match ? Math.max(highest, Number(match[1])) : highest;
      },
      FIRST_PRNC_NUMBER - 1
    );
    nextNumber = lastIssued + 1;
  }

  let codeValue = `PRNC-${String(nextNumber).padStart(4, "0")}`;
  while (await codeValueIsInUse(ctx, codeValue)) {
    nextNumber += 1;
    codeValue = `PRNC-${String(nextNumber).padStart(4, "0")}`;
  }

  if (counter) {
    await ctx.db.patch(counter._id, { lastIssued: nextNumber });
  } else {
    await ctx.db.insert("prncCodeCounters", {
      scope: COUNTER_SCOPE,
      lastIssued: nextNumber,
    });
  }

  const reservationId = await ctx.db.insert("registrationCodeClaims", {
    codeType: "PRNC",
    codeValue,
    createdAt: Date.now(),
  });

  return { reservationId, codeValue };
}

export async function claimPrncCode(
  ctx: MutationCtx,
  reservationId: Id<"registrationCodeClaims"> | undefined
) {
  if (!reservationId) {
    throw new Error("Generate a PRNC code before submitting the registration.");
  }

  const reservation = await ctx.db.get(reservationId);
  if (
    !reservation ||
    reservation.codeType !== "PRNC" ||
    reservation.claimedAt !== undefined
  ) {
    throw new Error("This PRNC code reservation is no longer available.");
  }

  await ctx.db.patch(reservationId, { claimedAt: Date.now() });
  return reservation.codeValue;
}

export async function getUniqueRegistrationCode(
  ctx: MutationCtx,
  codeType: string,
  submittedCode: string,
  reservationId?: Id<"registrationCodeClaims">,
  registrationScope?: string
) {
  const codeValue =
    codeType === "PRNC"
      ? await claimPrncCode(ctx, reservationId)
      : codeType === "CC"
        ? submittedCode
        : null;

  if (!codeValue || !codeValue.trim() || codeValue !== codeValue.trim()) {
    throw new Error("Enter a valid registration code.");
  }
  if (codeType === "CC" && !registrationScope) {
    throw new Error("Registration event is required for a contingent code.");
  }

  if (
    await codeValueIsInUse(
      ctx,
      codeValue,
      codeType === "PRNC" ? reservationId : undefined,
      codeType === "CC" ? registrationScope : undefined
    )
  ) {
    throw new Error(
      codeType === "CC"
        ? "This contingent code has already been used for this event."
        : "This PRNC code has already been used."
    );
  }

  if (codeType === "CC") {
    await ctx.db.insert("registrationCodeClaims", {
      codeType,
      codeValue,
      registrationScope,
      createdAt: Date.now(),
      claimedAt: Date.now(),
    });
  }

  return codeValue;
}

export async function preserveRegistrationCode(
  ctx: MutationCtx,
  codeType: string | undefined,
  codeValue: string | undefined,
  registrationScope?: string
) {
  if (!codeType || !codeValue) return;

  const existingClaims = await ctx.db
    .query("registrationCodeClaims")
    .withIndex("by_code_value", (q) => q.eq("codeValue", codeValue))
    .collect();

  if (codeType === "CC") {
    if (!registrationScope) {
      throw new Error("Registration event is required for a contingent code.");
    }
    if (
      existingClaims.some(
        (claim) =>
          claim.codeType === "CC" &&
          claim.registrationScope === registrationScope
      )
    ) {
      return;
    }
    const legacyClaim = existingClaims.find(
      (claim) =>
        claim.codeType === "CC" && claim.registrationScope === undefined
    );
    if (legacyClaim) {
      await ctx.db.patch(legacyClaim._id, { registrationScope });
      return;
    }
  } else if (existingClaims.some((claim) => claim.codeType === codeType)) {
    return;
  }

  await ctx.db.insert("registrationCodeClaims", {
    codeType,
    codeValue,
    ...(codeType === "CC" ? { registrationScope } : {}),
    createdAt: Date.now(),
    claimedAt: Date.now(),
  });
}

export async function updateRegistrationCode(
  ctx: MutationCtx,
  current: {
    codeType?: string;
    codeValue?: string;
    event?: string;
    game?: string;
  },
  nextCodeType: string | undefined,
  nextCodeValue: string | undefined,
  nextRegistrationScope?: string
) {
  const codeType = nextCodeType ?? current.codeType;
  const codeValue = nextCodeValue ?? current.codeValue;
  const currentRegistrationScope = current.event ?? current.game;

  if (
    codeType === current.codeType &&
    codeValue === current.codeValue &&
    (codeType !== "CC" ||
      currentRegistrationScope === nextRegistrationScope)
  ) {
    return {};
  }

  if (codeType === "PRNC") {
    const reservation = await reservePrncCode(ctx);
    await claimPrncCode(ctx, reservation.reservationId);
    await preserveRegistrationCode(
      ctx,
      current.codeType,
      current.codeValue,
      currentRegistrationScope
    );
    return { codeType, codeValue: reservation.codeValue };
  }

  if (codeType === "CC") {
    const updatedCodeValue = await getUniqueRegistrationCode(
      ctx,
      codeType,
      codeValue ?? "",
      undefined,
      nextRegistrationScope
    );
    await preserveRegistrationCode(
      ctx,
      current.codeType,
      current.codeValue,
      currentRegistrationScope
    );
    return { codeType, codeValue: updatedCodeValue };
  }

  throw new Error("Registration code type must be PRNC or CC.");
}
