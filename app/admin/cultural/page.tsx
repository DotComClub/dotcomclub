"use client";

import { AdminLogin } from "@/components/admin-login";
import { RegistrationActions } from "@/components/admin/registration-actions";
import { RegistrationFormControls } from "@/components/admin/registration-form-controls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { useMutation, useQuery } from "convex/react";
import { CalendarDays, Download, LogOut } from "lucide-react";
import { TECHNICAL_EVENT_TITLES } from "@/lib/technical-events";
import { useState } from "react";
import { toast } from "sonner";

const CULTURAL_EVENTS = [
  "Capture The Strike (Reel Making)",
  "Blackout Empire (Monopoly)",
  "The Masked Truth (Traitors)",
  "Red Handed (Murder Mystery)",
  "Beat Drop (Dance)",
  "La Couture Nights (Fashion Show)",
  "Static Carnival (Escape Room)",
  "Dead Air: The Hijacked Frequency (Debate)",
];
const normalizeEventName = (event: string) =>
  event.replace(/\s*\([^)]*\)\s*$/, "").trim().toLowerCase();

export default function AdminCulturalRegistrations() {
  const { isAuthenticated, login, logout } = useAdminAuth();
  const [selectedEvent, setSelectedEvent] = useState<string | null>(null);
  const [updatingEvent, setUpdatingEvent] = useState<string | null>(null);
  const allRegistrations = useQuery(
    api.culturalRegistrations.listCulturalRegistrations,
    isAuthenticated ? {} : "skip"
  );
  const formSettings = useQuery(
    api.eventFormSettings.listFormSettings,
    isAuthenticated ? { category: "cultural" } : "skip"
  );
  const registrations = allRegistrations?.filter(
    (registration) => !TECHNICAL_EVENT_TITLES.has(registration.event)
  );
  const filteredRegistrations = registrations?.filter(
    (registration) =>
      selectedEvent === null ||
      normalizeEventName(registration.event) ===
        normalizeEventName(selectedEvent)
  );
  const deleteRegistration = useMutation(
    api.culturalRegistrations.deleteCulturalRegistration
  );
  const updateRegistration = useMutation(
    api.culturalRegistrations.updateCulturalRegistration
  );
  const updateStatus = useMutation(
    api.culturalRegistrations.updateCulturalRegistrationStatus
  );
  const toggleFormStatus = useMutation(
    api.eventFormSettings.toggleFormStatus
  );

  if (!isAuthenticated) return <AdminLogin onLogin={login} />;

  const handleToggleForm = async (event: string, isOpen: boolean) => {
    setUpdatingEvent(event);
    try {
      await toggleFormStatus({
        category: "cultural",
        event,
        isOpen,
        updatedBy: "admin",
      });
      toast.success(`${event} registration form ${isOpen ? "opened" : "closed"}.`);
    } catch (error) {
      console.error(`Error updating ${event} registration form status:`, error);
      toast.error(`Could not update ${event} registration form status.`);
    } finally {
      setUpdatingEvent(null);
    }
  };

  const exportCSV = () => {
    if (!filteredRegistrations?.length) return;

    const rows = filteredRegistrations.flatMap((registration) =>
      (registration.participants?.length
        ? registration.participants
        : [
            {
              role: "INDIVIDUAL",
              name: registration.name,
              email: registration.email,
              phone: registration.phone,
              classYear: registration.classYear ?? "",
              collegeIdUrl: registration.collegeIdUrl,
              govtIdUrl: registration.govtIdUrl,
            },
          ]
      ).map((participant, index) => [
        registration.event,
        registration.collegeName,
        registration.codeType,
        registration.codeValue,
        registration.teamName ?? "",
        registration.entryFormat ?? "",
        registration.teamSize ?? "",
        participant.role,
        index + 1,
        participant.name,
        participant.email,
        participant.phone,
        participant.classYear,
        participant.collegeIdUrl ?? "",
        participant.govtIdUrl ?? "",
        registration.registrationFee,
        registration.paymentMethod,
        registration.upiTransactionId ?? "",
        registration.paymentScreenshotUrl ?? "",
        registration.additionalPaymentInfo ?? "",
        registration.verificationStatus,
        new Date(registration.submittedAt).toLocaleString(),
      ])
    );

    const headers = [
      "Event",
      "College",
      "Code Type",
      "Code",
      "Team",
      "Entry Format",
      "Team Size",
      "Participant Role",
      "Participant No",
      "Name",
      "Email",
      "Phone",
      "Class / Year",
      "College ID URL",
      "Govt ID URL",
      "Fee",
      "Payment Method",
      "UPI Reference",
      "Payment Screenshot",
      "Additional Payment Info",
      "Status",
      "Submitted",
    ];
    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((field) => `"${String(field).replaceAll('"', '""')}"`)
          .join(",")
      )
      .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `cultural-registrations-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const changeStatus = async (
    id: Id<"culturalRegistrations">,
    value: string
  ) => {
    if (value !== "pending" && value !== "verified" && value !== "rejected") {
      return;
    }

    try {
      await updateStatus({ id, status: value });
      toast.success("Registration status updated.");
    } catch (error) {
      console.error("Failed to update cultural registration status:", error);
      toast.error("Could not update registration status.");
    }
  };

  const DocumentLink = ({
    url,
    alt,
  }: {
    url?: string;
    alt: string;
  }) => {
    if (!url) return <span className="text-gray-500">Not provided</span>;
    const isImage = /\.(jpg|jpeg|png|webp)(\?|$)/i.test(url);

    if (!isImage) {
      return (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-cyan-400 underline"
        >
          Open document
        </a>
      );
    }

    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="block">
        <img
          src={url}
          alt={alt}
          className="h-20 w-32 rounded border border-cyan-500/30 object-cover"
        />
      </a>
    );
  };

  return (
    <div className="min-h-screen px-4 py-8 pt-32 bg-black text-white">
      <div className="mx-auto max-w-[1600px]">
        <div className="mb-8 flex items-center justify-between gap-4">
          <div>
            <h1 className="mb-2 flex items-center gap-3 text-3xl font-bold">
              <CalendarDays className="text-pink-400" />
              Cultural Registrations
            </h1>
            <p className="text-gray-400">
              {filteredRegistrations?.length ?? 0}{" "}
              {selectedEvent ? `${selectedEvent} entries` : "total entries"}
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              onClick={exportCSV}
              variant="outline"
              disabled={!filteredRegistrations?.length}
            >
              <Download className="mr-2 h-4 w-4" /> CSV
            </Button>
            <Button
              onClick={logout}
              variant="outline"
              className="border-red-500/30 text-red-400"
            >
              <LogOut className="mr-2 h-4 w-4" /> Logout
            </Button>
          </div>
        </div>

        <RegistrationFormControls
          title="Cultural registration forms"
          accentClass="border-pink-500/30"
          controls={CULTURAL_EVENTS.map((event) => ({
            event,
            isOpen:
              formSettings?.find(
                (setting) =>
                  normalizeEventName(setting.event) ===
                  normalizeEventName(event)
              )?.isOpen ?? true,
            isLoading: formSettings === undefined,
            isUpdating: updatingEvent === event,
          }))}
          onToggle={handleToggleForm}
        />

        <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <button
            type="button"
            aria-pressed={selectedEvent === null}
            onClick={() => setSelectedEvent(null)}
            className={`rounded-lg border p-4 text-left transition-colors ${
              selectedEvent === null
                ? "border-pink-400 bg-pink-500/15"
                : "border-white/10 bg-black hover:border-pink-500/50"
            }`}
          >
            <span className="block font-semibold">All cultural events</span>
            <span className="mt-1 block text-sm text-gray-400">
              {registrations?.length ?? 0} registrations
            </span>
          </button>
          {CULTURAL_EVENTS.map((event) => {
            const count =
              registrations?.filter(
                (registration) =>
                  normalizeEventName(registration.event) ===
                  normalizeEventName(event)
              ).length ?? 0;
            const isSelected = selectedEvent === event;

            return (
              <button
                key={event}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedEvent(event)}
                className={`rounded-lg border p-4 text-left transition-colors ${
                  isSelected
                    ? "border-pink-400 bg-pink-500/15"
                    : "border-white/10 bg-black hover:border-pink-500/50"
                }`}
              >
                <span className="block font-semibold">{event}</span>
                <span className="mt-1 block text-sm text-gray-400">
                  {count} registrations
                </span>
              </button>
            );
          })}
        </div>

        <Card className="border-pink-500/30 bg-black">
          <CardHeader>
            <CardTitle>
              {selectedEvent
                ? `${selectedEvent} registrations`
                : "All cultural registrations"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {registrations === undefined ? (
              <p className="text-gray-400">Loading registrations...</p>
            ) : filteredRegistrations?.length === 0 ? (
              <p className="text-gray-400">
                {selectedEvent
                  ? `No ${selectedEvent} registrations yet.`
                  : "No cultural registrations yet."}
              </p>
            ) : (
              <div className="space-y-4">
                {filteredRegistrations?.map((registration) => (
                  <div
                    key={registration._id}
                    className="rounded border border-white/10 p-4"
                  >
                    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="text-xl font-semibold">
                          {registration.event}
                        </h2>
                        <p className="text-sm text-gray-400">
                          {registration.collegeName}
                          {registration.teamName
                            ? ` · Team: ${registration.teamName}`
                            : ""}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label={`Update status for ${registration.event}`}
                          value={registration.verificationStatus}
                          onChange={(event) =>
                            changeStatus(registration._id, event.target.value)
                          }
                          className="h-9 rounded-md border border-white/15 bg-gray-900 px-2 text-sm text-white"
                        >
                          <option value="pending">Pending</option>
                          <option value="verified">Approved</option>
                          <option value="rejected">Rejected</option>
                        </select>
                        <RegistrationActions
                          title={registration.event}
                          fields={(() => {
                            const {
                              _id,
                              _creationTime,
                              submittedAt,
                              verificationStatus,
                              ...fields
                            } = registration;
                            void _id;
                            void _creationTime;
                            void submittedAt;
                            void verificationStatus;
                            return fields;
                          })()}
                          onSave={(updates) =>
                            updateRegistration({
                              id: registration._id,
                              updates,
                            })
                          }
                          onDelete={() =>
                            deleteRegistration({ id: registration._id })
                          }
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                      <div className="text-sm">
                        <span className="text-gray-500">Registration code</span>
                        <p>{registration.codeType}: {registration.codeValue}</p>
                      </div>
                      <div className="text-sm">
                        <span className="text-gray-500">Entry</span>
                        <p>
                          {registration.entryFormat ?? "-"}
                          {registration.teamSize
                            ? ` · ${registration.teamSize} participants`
                            : ""}
                        </p>
                      </div>
                      <div className="text-sm">
                        <span className="text-gray-500">Payment</span>
                        <p>{registration.paymentMethod} · {registration.registrationFee}</p>
                        {registration.upiTransactionId && (
                          <p className="break-all text-gray-400">
                            Ref: {registration.upiTransactionId}
                          </p>
                        )}
                      </div>
                      <div className="text-sm">
                        <span className="text-gray-500">Submitted</span>
                        <p>{new Date(registration.submittedAt).toLocaleString()}</p>
                      </div>
                    </div>

                    {registration.additionalPaymentInfo && (
                      <p className="mt-3 text-sm text-gray-400">
                        Additional payment info: {registration.additionalPaymentInfo}
                      </p>
                    )}

                    <div className="mt-4">
                      <span className="text-sm text-gray-500">Payment proof</span>
                      <div className="mt-2">
                        <DocumentLink
                          url={registration.paymentScreenshotUrl}
                          alt={`Payment proof for ${registration.event}`}
                        />
                      </div>
                    </div>

                    <div className="mt-5 grid gap-3 lg:grid-cols-2">
                      {(registration.participants?.length
                        ? registration.participants
                        : [
                            {
                              role: "INDIVIDUAL",
                              name: registration.name,
                              email: registration.email,
                              phone: registration.phone,
                              classYear: registration.classYear ?? "",
                              collegeIdUrl: registration.collegeIdUrl,
                              govtIdUrl: registration.govtIdUrl,
                            },
                          ]
                      ).map((participant, index) => (
                        <div
                          key={`${participant.email}-${index}`}
                          className="grid gap-3 rounded border border-white/10 p-3 sm:grid-cols-[1fr_128px_128px]"
                        >
                          <div className="text-sm">
                            <Badge variant="secondary" className="mb-2">
                              {participant.role}
                            </Badge>
                            <p className="font-medium">{participant.name}</p>
                            <p className="break-all text-gray-400">
                              {participant.email} · {participant.phone}
                            </p>
                            <p className="text-gray-500">
                              {participant.classYear}
                            </p>
                          </div>
                          <div>
                            <span className="mb-1 block text-xs text-gray-500">College ID</span>
                            <DocumentLink
                              url={participant.collegeIdUrl}
                              alt={`College ID for ${participant.name}`}
                            />
                          </div>
                          <div>
                            <span className="mb-1 block text-xs text-gray-500">Govt ID</span>
                            <DocumentLink
                              url={participant.govtIdUrl}
                              alt={`Government ID for ${participant.name}`}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
