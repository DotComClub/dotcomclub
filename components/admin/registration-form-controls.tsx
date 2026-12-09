import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";

export type RegistrationFormControl = {
  event: string;
  isOpen: boolean;
  isLoading: boolean;
  isUpdating: boolean;
};

export function RegistrationFormControls({
  title,
  accentClass,
  controls,
  onToggle,
}: {
  title: string;
  accentClass: string;
  controls: RegistrationFormControl[];
  onToggle: (event: string, isOpen: boolean) => void;
}) {
  return (
    <Card className={`mb-4 border-white/10 bg-black ${accentClass}`}>
      <CardContent className="p-3">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-1">
          <h2 className="text-sm font-semibold text-white">{title}</h2>
          <p className="text-xs text-gray-500">Manage each event form</p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {controls.map(({ event, isOpen, isLoading, isUpdating }) => (
            <div
              key={event}
              className="flex min-w-0 items-center justify-between gap-2 rounded-md border border-white/10 px-3 py-2"
            >
              <span className="truncate text-sm text-gray-200" title={event}>
                {event}
              </span>
              <div className="flex shrink-0 items-center gap-2">
                <span
                  className={`text-xs font-medium ${
                    isLoading
                      ? "text-gray-500"
                      : isOpen
                      ? "text-green-400"
                      : "text-red-400"
                  }`}
                >
                  {isLoading ? "Loading" : isOpen ? "Open" : "Closed"}
                </span>
                <Switch
                  checked={isOpen}
                  disabled={isLoading || isUpdating}
                  onCheckedChange={(checked) => onToggle(event, checked)}
                  aria-label={`${isOpen ? "Close" : "Open"} ${event} registration form`}
                  className="data-[state=checked]:bg-green-600"
                />
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
