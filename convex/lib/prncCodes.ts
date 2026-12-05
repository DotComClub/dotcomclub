import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

const PRNC_CODE_MIN = 10_000_000;
const PRNC_CODE_RANGE = 90_000_000;
const MAX_PRNC_CODE_ATTEMPTS = 100;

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
  for (let attempt = 0; attempt < MAX_PRNC_CODE_ATTEMPTS; attempt++) {
    const number =
      PRNC_CODE_MIN + Math.floor(Math.random() * PRNC_CODE_RANGE);
    const codeValue = `PRNC-${number}`;
    if (await codeValueIsInUse(ctx, codeValue)) continue;

    const reservationId = await ctx.db.insert("registrationCodeClaims", {
      codeType: "PRNC",
      codeValue,
      createdAt: Date.now(),
    });

    return { reservationId, codeValue };
  }

  throw new Error("Could not generate a unique PRNC code. Please try again.");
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
  let codeValue =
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

  const codeIsInUse = await codeValueIsInUse(
    ctx,
    codeValue,
    codeType === "PRNC" ? reservationId : undefined,
    codeType === "CC" ? registrationScope : undefined
  );

  if (codeIsInUse && codeType === "PRNC") {
    const replacement = await reservePrncCode(ctx);
    codeValue = await claimPrncCode(ctx, replacement.reservationId);
  } else if (codeIsInUse) {
    throw new Error(
      "This contingent code has already been used for this event."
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
