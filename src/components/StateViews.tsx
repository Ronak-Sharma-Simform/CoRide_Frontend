import { WifiOff } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export const OfflineBanner = () => (
  <Alert role="status" aria-live="polite">
    <WifiOff />
    <AlertTitle>You are offline</AlertTitle>
    <AlertDescription>
      Showing the last data we have. Actions are paused until you reconnect.
    </AlertDescription>
  </Alert>
);

export const LoadingView = ({ label }: { label: string }) => (
  <div
    role="status"
    aria-live="polite"
    className="flex items-center gap-2 text-sm text-muted-foreground"
  >
    <Spinner />
    <span>{label}</span>
  </div>
);

export const ErrorView = ({
  message,
  onRetry,
  disabled = false,
}: {
  message: string;
  onRetry?: () => void;
  disabled?: boolean;
}) => (
  <Alert variant="destructive">
    <AlertTitle>Something went wrong</AlertTitle>
    <AlertDescription>
      <p>{message}</p>
      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          className="mt-2"
          disabled={disabled}
          onClick={onRetry}
        >
          Try again
        </Button>
      )}
    </AlertDescription>
  </Alert>
);

export const EmptyView = ({ children }: { children: React.ReactNode }) => (
  <p className="text-sm text-muted-foreground">{children}</p>
);
