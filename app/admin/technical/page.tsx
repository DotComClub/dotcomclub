"use client";

import { AdminLogin } from "@/components/admin-login";
import { RegistrationActions } from "@/components/admin/registration-actions";
import { RegistrationFormControls } from "@/components/admin/registration-form-controls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { api } from "@/convex/_generated/api";
import { useMutation, useQuery } from "convex/react";
import { Code2, Download, LogOut } from "lucide-react";
import { TECHNICAL_EVENTS } from "@/lib/technical-events";
import { useState } from "react";
import { toast } from "sonner";

export default function AdminTechnicalRegistrations() {
  const { isAuthenticated, login, logout } = useAdminAuth();
  const [selectedEvent, setSelectedEvent] = useState<string | null>(null);
  const [updatingEvent, setUpdatingEvent] = useState<string | null>(null);
  const registrations = useQuery(
    api.technicalRegistrations.listTechnicalRegistrations,
    isAuthenticated ? {} : "skip"
  );
  const formSettings = useQuery(
    api.eventFormSettings.listFormSettings,
    isAuthenticated ? { category: "technical" } : "skip"
  );
  const eventOptions = [
    ...TECHNICAL_EVENTS.map((event) => event.title),
    ...Array.from(
      new Set(
        (registrations ?? [])
          .map((registration) => registration.event.trim())
          .filter(
            (event) =>
              event &&
              !TECHNICAL_EVENTS.some(
                (knownEvent) =>
                  knownEvent.title.toLowerCase() === event.toLowerCase()
              )
          )
      )
    ),
  ];
  const filteredRegistrations = registrations?.filter(
    (registration) =>
      selectedEvent === null ||
      registration.event.trim().toLowerCase() === selectedEvent.toLowerCase()
  );
  const deleteRegistration = useMutation(
    api.technicalRegistrations.deleteTechnicalRegistration
  );
  const deleteLegacyRegistration = useMutation(
    api.technicalRegistrations.deleteLegacyTechnicalRegistration
  );
  const updateRegistration = useMutation(
    api.technicalRegistrations.updateTechnicalRegistration
  );
  const updateLegacyRegistration = useMutation(
    api.technicalRegistrations.updateLegacyTechnicalRegistration
  );
  const updateRegistrationStatus = useMutation(
    api.technicalRegistrations.updateTechnicalRegistrationStatus
  );
  const updateLegacyStatus = useMutation(
    api.technicalRegistrations.updateLegacyTechnicalRegistrationStatus
  );
  const toggleFormStatus = useMutation(
    api.eventFormSettings.toggleFormStatus
  );

  if (!isAuthenticated) return <AdminLogin onLogin={login} />;

  const handleToggleForm = async (event: string, isOpen: boolean) => {
    setUpdatingEvent(event);
    try {
      await toggleFormStatus({
        category: "technical",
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
    link.download = `technical-registrations-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const changeStatus = async (
    registration: NonNullable<typeof registrations>[number],
    value: string
  ) => {
    if (value !== "pending" && value !== "verified" && value !== "rejected") {
      return;
    }

    try {
      if (registration.source === "legacy") {
        await updateLegacyStatus({ id: registration._id, status: value });
      } else {
        await updateRegistrationStatus({ id: registration._id, status: value });
      }
      toast.success("Registration status updated.");
    } catch (error) {
      console.error("Failed to update technical registration status:", error);
      toast.error("Could not update registration status.");
    }
  };

  const DocumentLink = ({ url, alt }: { url?: string; alt: string }) => {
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
              <Code2 className="text-violet-400" />
              Technical Registrations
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
          title="Technical registration forms"
          accentClass="border-violet-500/30"
          controls={eventOptions.map((event) => ({
            event,
            isOpen:
              formSettings?.find(
                (setting) => setting.event === event.trim().toLowerCase()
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
                ? "border-violet-400 bg-violet-500/15"
                : "border-white/10 bg-black hover:border-violet-500/50"
            }`}
          >
            <span className="block font-semibold">All technical events</span>
            <span className="mt-1 block text-sm text-gray-400">
              {registrations?.length ?? 0} registrations
            </span>
          </button>
          {eventOptions.map((event) => {
            const count =
              registrations?.filter(
                (registration) =>
                  registration.event.trim().toLowerCase() ===
                  event.toLowerCase()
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
                    ? "border-violet-400 bg-violet-500/15"
                    : "border-white/10 bg-black hover:border-violet-500/50"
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

        <Card className="border-violet-500/30 bg-black">
          <CardHeader>
            <CardTitle>
              {selectedEvent
                ? `${selectedEvent} registrations`
                : "All technical registrations"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {registrations === undefined ? (
              <p className="text-gray-400">Loading registrations...</p>
            ) : filteredRegistrations?.length === 0 ? (
              <p className="text-gray-400">
                {selectedEvent
                  ? `No ${selectedEvent} registrations yet.`
                  : "No technical registrations yet."}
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
                            changeStatus(registration, event.target.value)
                          }
                          className="h-9 rounded-md border border-white/15 bg-gray-900 px-2 text-sm text-white"
                        >
                          <option value="pending">Pending</option>
                          <option value="verified">Approved</option>
                          <option value="rejected">Rejected</option>
                        </select>
                        {registration.source === "legacy" ? (
                          <RegistrationActions
                            title={registration.event}
                            fields={(() => {
                              const {
                                _id,
                                _creationTime,
                                submittedAt,
                                verificationStatus,
                                source,
                                ...fields
                              } = registration;
                              void _id;
                              void _creationTime;
                              void submittedAt;
                              void verificationStatus;
                              void source;
                              return fields;
                            })()}
                            onSave={(updates) =>
                              updateLegacyRegistration({
                                id: registration._id,
                                updates,
                              })
                            }
                            onDelete={() =>
                              deleteLegacyRegistration({ id: registration._id })
                            }
                          />
                        ) : (
                          <RegistrationActions
                            title={registration.event}
                            fields={(() => {
                              const {
                                _id,
                                _creationTime,
                                submittedAt,
                                verificationStatus,
                                source,
                                ...fields
                              } = registration;
                              void _id;
                              void _creationTime;
                              void submittedAt;
                              void verificationStatus;
                              void source;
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
                        )}
                      </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                      <div className="text-sm">
                        <span className="text-gray-500">Registration code</span>
                        <p>
                          {registration.codeType}: {registration.codeValue}
                        </p>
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
                        <p>
                          {registration.paymentMethod} ·{" "}
                          {registration.registrationFee}
                        </p>
                        {registration.upiTransactionId && (
                          <p className="break-all text-gray-400">
                            Ref: {registration.upiTransactionId}
                          </p>
                        )}
                      </div>
                      <div className="text-sm">
                        <span className="text-gray-500">Submitted</span>
                        <p>
                          {new Date(registration.submittedAt).toLocaleString()}
                        </p>
                      </div>
                    </div>

                    {registration.additionalPaymentInfo && (
                      <p className="mt-3 text-sm text-gray-400">
                        Additional payment info:{" "}
                        {registration.additionalPaymentInfo}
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
