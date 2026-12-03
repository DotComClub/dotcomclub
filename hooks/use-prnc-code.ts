"use client";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useMutation } from "convex/react";
import { useCallback, useEffect, useRef, useState } from "react";

type PrncReservation = {
  reservationId: Id<"registrationCodeClaims">;
  codeValue: string;
};

export function usePrncCode(isSelected: boolean, scopeKey: string) {
  const reserveCode = useMutation(
    api.prncCodes.reservePrncCodeForRegistration
  );
  const [reservation, setReservation] = useState<PrncReservation | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState("");
  const reservationRef = useRef<PrncReservation | null>(null);
  const reservationRequestRef = useRef<Promise<PrncReservation> | null>(null);
  const activeScopeRef = useRef(scopeKey);
  activeScopeRef.current = scopeKey;

  const ensurePrncCode = useCallback(() => {
    if (reservationRef.current) {
      return Promise.resolve(reservationRef.current);
    }

    if (!reservationRequestRef.current) {
      setIsGenerating(true);
      setGenerationError("");
      const request = reserveCode({}).then(
        (result) => {
          if (activeScopeRef.current === scopeKey) {
            reservationRef.current = result;
            setReservation(result);
          }
          if (reservationRequestRef.current === request) {
            reservationRequestRef.current = null;
            setIsGenerating(false);
          }
          return result;
        },
        (error: unknown) => {
          if (activeScopeRef.current === scopeKey) {
            setGenerationError(
              error instanceof Error
                ? error.message
                : "Could not generate a PRNC code."
            );
          }
          if (reservationRequestRef.current === request) {
            reservationRequestRef.current = null;
            setIsGenerating(false);
          }
          throw error;
        }
      );
      reservationRequestRef.current = request;
    }

    return reservationRequestRef.current;
  }, [reserveCode, scopeKey]);

  useEffect(() => {
    reservationRef.current = null;
    reservationRequestRef.current = null;
    setReservation(null);
    setIsGenerating(false);
    setGenerationError("");
  }, [scopeKey]);

  useEffect(() => {
    if (isSelected && !reservationRef.current) {
      void ensurePrncCode().catch((error: unknown) => {
        setGenerationError(
          error instanceof Error ? error.message : "Could not generate a PRNC code."
        );
      });
    }
  }, [ensurePrncCode, isSelected]);

  return {
    reservation,
    isGenerating,
    generationError,
    ensurePrncCode,
  };
}
