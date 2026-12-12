import { internalMutation } from "./_generated/server";
import { claimPrncCode, reservePrncCode } from "./lib/prncCodes";

const VALORANT_TEAM_FEE = "₹500 per team";
const VALORANT_PLAYER_FEE = "₹100 per player";
const VALORANT_PLAYER_COUNT = 5;

export const splitLegacyValorantTeam = internalMutation({
  args: {},
  handler: async (ctx) => {
    const valorantRegistrations = await ctx.db
      .query("esportsRegistrations")
      .withIndex("by_game", (q) => q.eq("game", "VALORANT"))
      .collect();
    const legacyTeams = valorantRegistrations.filter(
      (registration) =>
        registration.teamName &&
        registration.registrationFee === VALORANT_TEAM_FEE &&
        registration.players?.length === VALORANT_PLAYER_COUNT
    );
    if (legacyTeams.length > 1) {
      throw new Error(
        "Expected exactly one legacy Valorant team registration; no records were changed."
      );
    }
    const source = legacyTeams[0];
    if (!source) return { migrated: false, registrationCount: 0 };
    const registrationId = source._id;

    const existingArchive = await ctx.db
      .query("valorantTeamRegistrationArchives")
      .withIndex("by_source_registration", (q) =>
        q.eq("sourceRegistrationId", registrationId)
      )
      .first();
    if (existingArchive) {
      return {
        migrated: false,
        registrationCount: existingArchive.migratedRegistrationIds.length,
      };
    }

    if (
      source.game.trim().toUpperCase() !== "VALORANT" ||
      !source.teamName ||
      source.registrationFee !== VALORANT_TEAM_FEE ||
      !source.players ||
      source.players.length !== VALORANT_PLAYER_COUNT
    ) {
      throw new Error(
        "Only a five-player ₹500 Valorant team registration can be split."
      );
    }

    const players = source.players.map((player) => ({
      ...player,
      collegeIdUrl: player.collegeIdUrl ?? player.collegeId,
    }));
    if (
      players.some(
        (player) =>
          !player.name.trim() ||
          !player.email.trim() ||
          !player.ign.trim() ||
          !player.number.trim() ||
          !player.collegeName.trim() ||
          !player.collegeIdUrl ||
          !player.govtIdUrl
      )
    ) {
      throw new Error(
        "Every player needs complete contact, IGN, and ID details before splitting."
      );
    }

    const original = {
      game: source.game,
      ...(source.codeType !== undefined ? { codeType: source.codeType } : {}),
      ...(source.codeValue !== undefined ? { codeValue: source.codeValue } : {}),
      ...(source.name !== undefined ? { name: source.name } : {}),
      ...(source.email !== undefined ? { email: source.email } : {}),
      ...(source.phone !== undefined ? { phone: source.phone } : {}),
      ...(source.ign !== undefined ? { ign: source.ign } : {}),
      ...(source.collegeId !== undefined ? { collegeId: source.collegeId } : {}),
      ...(source.collegeIdUrl !== undefined
        ? { collegeIdUrl: source.collegeIdUrl }
        : {}),
      ...(source.govtIdUrl !== undefined ? { govtIdUrl: source.govtIdUrl } : {}),
      ...(source.collegeName !== undefined
        ? { collegeName: source.collegeName }
        : {}),
      ...(source.playerTag !== undefined ? { playerTag: source.playerTag } : {}),
      ...(source.teamName !== undefined ? { teamName: source.teamName } : {}),
      players: source.players,
      ...(source.paymentMethod !== undefined
        ? { paymentMethod: source.paymentMethod }
        : {}),
      ...(source.registrationFee !== undefined
        ? { registrationFee: source.registrationFee }
        : {}),
      ...(source.upiTransactionId !== undefined
        ? { upiTransactionId: source.upiTransactionId }
        : {}),
      ...(source.paymentScreenshotUrl !== undefined
        ? { paymentScreenshotUrl: source.paymentScreenshotUrl }
        : {}),
      ...(source.additionalPaymentInfo !== undefined
        ? { additionalPaymentInfo: source.additionalPaymentInfo }
        : {}),
      ...(source.declarationAccepted !== undefined
        ? { declarationAccepted: source.declarationAccepted }
        : {}),
      submittedAt: source.submittedAt,
      verificationStatus: source.verificationStatus,
    };
    const archiveId = await ctx.db.insert("valorantTeamRegistrationArchives", {
      sourceRegistrationId: registrationId,
      archivedAt: Date.now(),
      original,
      migratedRegistrationIds: [],
    });

    const paymentNote =
      `Split from Valorant team registration ${registrationId}. ` +
      "The original ₹500 team payment covers five ₹100 entries; shared proof is retained.";
    const additionalPaymentInfo = [
      source.additionalPaymentInfo,
      paymentNote,
    ]
      .filter(Boolean)
      .join("\n");
    const migratedRegistrationIds = [];

    for (const [index, player] of players.entries()) {
      if (!player.collegeIdUrl || !player.govtIdUrl) {
        throw new Error(
          "Every player needs complete contact, IGN, and ID details before splitting."
        );
      }
      const reservation = await reservePrncCode(ctx);
      const codeValue = await claimPrncCode(ctx, reservation.reservationId);
      const entry = {
        game: "VALORANT",
        codeType: "PRNC",
        codeValue,
        name: player.name.trim(),
        email: player.email.trim(),
        phone: player.number.trim(),
        ign: player.ign.trim(),
        ...(player.collegeId ? { collegeId: player.collegeId } : {}),
        collegeIdUrl: player.collegeIdUrl,
        govtIdUrl: player.govtIdUrl,
        collegeName: player.collegeName.trim(),
        registrationFee: VALORANT_PLAYER_FEE,
        additionalPaymentInfo,
        ...(source.paymentMethod !== undefined
          ? { paymentMethod: source.paymentMethod }
          : {}),
        ...(source.upiTransactionId !== undefined
          ? { upiTransactionId: source.upiTransactionId }
          : {}),
        ...(source.paymentScreenshotUrl !== undefined
          ? { paymentScreenshotUrl: source.paymentScreenshotUrl }
          : {}),
        ...(source.declarationAccepted !== undefined
          ? { declarationAccepted: source.declarationAccepted }
          : {}),
        submittedAt: source.submittedAt,
        verificationStatus: source.verificationStatus,
      };

      if (index === 0) {
        await ctx.db.patch(registrationId, {
          ...entry,
          teamName: undefined,
          players: undefined,
          playerTag: undefined,
        });
        migratedRegistrationIds.push(registrationId);
      } else {
        migratedRegistrationIds.push(
          await ctx.db.insert("esportsRegistrations", entry)
        );
      }
    }

    await ctx.db.patch(archiveId, { migratedRegistrationIds });
    return { migrated: true, registrationCount: migratedRegistrationIds.length };
  },
});
