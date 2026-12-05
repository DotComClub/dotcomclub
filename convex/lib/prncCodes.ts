import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

const PRNC_CODE_MIN = 10_000_000;
const PRNC_CODE_RANGE = 90_000_000;
const MAX_PRNC_CODE_ATTEMPTS = 100;

function normalizeIdentifier(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed.toLowerCase() : undefined;
}

function matchesCcConflict(
  entry: {
    codeType?: string;
    registrationScope?: string;
    teamName?: string;
    participantName?: string;
  },
  registrationScope: string,
  normalizedTeamName: string | undefined,
  normalizedParticipantName: string | undefined
) {
  if (entry.codeType !== "CC") return true;
  if (entry.registrationScope !== registrationScope) return false;
  if (normalizedTeamName) {
    return normalizeIdentifier(entry.teamName) === normalizedTeamName;
  }
  if (normalizedParticipantName) {
    return (
      !normalizeIdentifier(entry.teamName) &&
      normalizeIdentifier(entry.participantName) === normalizedParticipantName
    );
  }
  return false;
}

async function codeValueIsInUse(
  ctx: MutationCtx,
  codeValue: string,
  exceptReservationId?: Id<"registrationCodeClaims">,
  registrationScope?: string,
  teamName?: string,
  participantName?: string,
  exceptRegistrationId?: string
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
      id: String(registration._id),
      codeType: registration.codeType,
      registrationScope: registration.event,
      teamName: registration.teamName,
      participantName: registration.name,
    })),
    ...technical.map((registration) => ({
      id: String(registration._id),
      codeType: registration.codeType,
      registrationScope: registration.event,
      teamName: registration.teamName,
      participantName: registration.name,
    })),
    ...esports.map((registration) => ({
      id: String(registration._id),
      codeType: registration.codeType,
      registrationScope: registration.game,
      teamName: registration.teamName,
      participantName: registration.name,
    })),
  ];

  if (registrationScope === undefined) {
    return registrations.length > 0 || claims.length > 0;
  }

  const normalizedTeamName = normalizeIdentifier(teamName);
  const normalizedParticipantName = normalizeIdentifier(participantName);

  const registrationInUse = registrations.some(
    (registration) =>
      !(exceptRegistrationId && registration.id === exceptRegistrationId) &&
      matchesCcConflict(
        registration,
        registrationScope,
        normalizedTeamName,
        normalizedParticipantName
      )
  );

  const claimInUse = claims.some(
    (claim) =>
      claim._id !== exceptReservationId &&
      matchesCcConflict(
        claim,
        registrationScope,
        normalizedTeamName,
        normalizedParticipantName
      )
  );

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
  registrationScope?: string,
  teamName?: string,
  participantName?: string,
  exceptRegistrationId?: string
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
  if (
    codeType === "CC" &&
    teamName !== undefined &&
    !normalizeIdentifier(teamName)
  ) {
    throw new Error("Enter a valid team name.");
  }
  if (
    codeType === "CC" &&
    teamName === undefined &&
    !normalizeIdentifier(participantName)
  ) {
    throw new Error("Enter a valid player name.");
  }

  const codeIsInUse = await codeValueIsInUse(
    ctx,
    codeValue,
    codeType === "PRNC" ? reservationId : undefined,
    codeType === "CC" ? registrationScope : undefined,
    codeType === "CC" ? teamName : undefined,
    codeType === "CC" && teamName === undefined ? participantName : undefined,
    exceptRegistrationId
  );

  if (codeIsInUse && codeType === "PRNC") {
    const replacement = await reservePrncCode(ctx);
    codeValue = await claimPrncCode(ctx, replacement.reservationId);
  } else if (codeIsInUse) {
    throw new Error(
      normalizeIdentifier(teamName)
        ? "This contingent code has already been used with this team name for this event. Please use a different team name."
        : "This contingent code has already been used with this player name for this event. Please use a different player name."
    );
  }

  if (codeType === "CC") {
    const trimmedTeamName = teamName?.trim() || undefined;
    const trimmedParticipantName = !trimmedTeamName
      ? participantName?.trim() || undefined
      : undefined;
    await ctx.db.insert("registrationCodeClaims", {
      codeType,
      codeValue,
      registrationScope,
      ...(trimmedTeamName ? { teamName: trimmedTeamName } : {}),
      ...(trimmedParticipantName
        ? { participantName: trimmedParticipantName }
        : {}),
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
  registrationScope?: string,
  teamName?: string,
  participantName?: string
) {
  if (!codeType || !codeValue) return;

  const existingClaims = await ctx.db
    .query("registrationCodeClaims")
    .withIndex("by_code_value", (q) => q.eq("codeValue", codeValue))
    .collect();

  const trimmedTeamName = teamName?.trim() || undefined;
  const trimmedParticipantName = !trimmedTeamName
    ? participantName?.trim() || undefined
    : undefined;

  if (codeType === "CC") {
    if (!registrationScope) {
      throw new Error("Registration event is required for a contingent code.");
    }
    const normalizedTeamName = normalizeIdentifier(trimmedTeamName);
    const normalizedParticipantName = normalizeIdentifier(trimmedParticipantName);
    if (
      existingClaims.some(
        (claim) =>
          claim.codeType === "CC" &&
          claim.registrationScope === registrationScope &&
          (normalizedTeamName
            ? normalizeIdentifier(claim.teamName) === normalizedTeamName
            : !normalizeIdentifier(claim.teamName) &&
              normalizeIdentifier(claim.participantName) ===
                normalizedParticipantName)
      )
    ) {
      return;
    }
  } else if (existingClaims.some((claim) => claim.codeType === codeType)) {
    return;
  }

  await ctx.db.insert("registrationCodeClaims", {
    codeType,
    codeValue,
    ...(codeType === "CC" ? { registrationScope } : {}),
    ...(codeType === "CC" && trimmedTeamName
      ? { teamName: trimmedTeamName }
      : {}),
    ...(codeType === "CC" && trimmedParticipantName
      ? { participantName: trimmedParticipantName }
      : {}),
    createdAt: Date.now(),
    claimedAt: Date.now(),
  });
}

export async function updateRegistrationCode(
  ctx: MutationCtx,
  current: {
    _id: string;
    codeType?: string;
    codeValue?: string;
    event?: string;
    game?: string;
    teamName?: string;
    name?: string;
  },
  nextCodeType: string | undefined,
  nextCodeValue: string | undefined,
  nextRegistrationScope?: string,
  nextTeamName?: string,
  nextParticipantName?: string
) {
  const codeType = nextCodeType ?? current.codeType;
  const codeValue = nextCodeValue ?? current.codeValue;
  const currentRegistrationScope = current.event ?? current.game;
  const nextTeamNameValue =
    nextTeamName !== undefined ? nextTeamName : current.teamName;
  const nextParticipantNameValue =
    nextParticipantName !== undefined ? nextParticipantName : current.name;

  const isSameTeam =
    normalizeIdentifier(current.teamName) ===
    normalizeIdentifier(nextTeamNameValue);
  const isSameSoloPlayer =
    normalizeIdentifier(nextTeamNameValue) !== undefined ||
    normalizeIdentifier(current.name) ===
      normalizeIdentifier(nextParticipantNameValue);

  if (
    codeType === current.codeType &&
    codeValue === current.codeValue &&
    (codeType !== "CC" ||
      (currentRegistrationScope === nextRegistrationScope &&
        isSameTeam &&
        isSameSoloPlayer))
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
      currentRegistrationScope,
      current.teamName,
      current.name
    );
    return { codeType, codeValue: reservation.codeValue };
  }

  if (codeType === "CC") {
    const updatedCodeValue = await getUniqueRegistrationCode(
      ctx,
      codeType,
      codeValue ?? "",
      undefined,
      nextRegistrationScope,
      nextTeamNameValue,
      nextParticipantNameValue,
      current._id
    );
    const sameCodeAndScope =
      current.codeType === "CC" &&
      current.codeValue === codeValue &&
      currentRegistrationScope === nextRegistrationScope;

    if (sameCodeAndScope) {
      // Remove the stale CC claim for the old team/player name on rename so reverting stays allowed.
      const normalizedOldTeam = normalizeIdentifier(current.teamName);
      const normalizedOldPlayer = !normalizedOldTeam
        ? normalizeIdentifier(current.name)
        : undefined;
      if (normalizedOldTeam || normalizedOldPlayer) {
        const claims = await ctx.db
          .query("registrationCodeClaims")
          .withIndex("by_code_value", (q) => q.eq("codeValue", codeValue ?? ""))
          .collect();
        const staleClaim = claims.find(
          (claim) =>
            claim.codeType === "CC" &&
            claim.registrationScope === currentRegistrationScope &&
            (normalizedOldTeam
              ? normalizeIdentifier(claim.teamName) === normalizedOldTeam
              : !normalizeIdentifier(claim.teamName) &&
                normalizeIdentifier(claim.participantName) ===
                  normalizedOldPlayer)
        );
        if (staleClaim) {
          await ctx.db.delete(staleClaim._id);
        }
      }
    } else {
      await preserveRegistrationCode(
        ctx,
        current.codeType,
        current.codeValue,
        currentRegistrationScope,
        current.teamName,
        current.name
      );
    }
    return { codeType, codeValue: updatedCodeValue };
  }

  throw new Error("Registration code type must be PRNC or CC.");
}
