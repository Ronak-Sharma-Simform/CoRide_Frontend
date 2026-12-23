import { useEffect } from "react";
import {
  EmptyView,
  ErrorView,
  LoadingView,
  OfflineBanner,
} from "@/components/StateViews";
import { useNow } from "@/hooks/useNow";
import { useOnline } from "@/hooks/useOnline";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAppDispatch, useAppSelector } from "@/hooks/hooks";
import {
  cancelBooking,
  getMyBookings,
} from "@/features/booking/store/booking.thunk";
import {
  ACTIVE_BOOKING_STATUSES,
  formatRupees,
  type TBooking,
} from "@/features/booking/validations/booking.validations";

const STATUS_TEXT: Record<TBooking["status"], string> = {
  PENDING: "Waiting for the driver",
  WAITLISTED: "On the waitlist",
  ACCEPTED: "Accepted",
  REJECTED: "Rejected by the driver",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired (no answer in time)",
};

// "14:05" style countdown to the expiry time.
const countdown = (iso: string | null, now: number): string | null => {
  if (!iso) return null;
  const seconds = Math.max(
    0,
    Math.ceil((new Date(iso).getTime() - now) / 1000),
  );
  const mm = Math.floor(seconds / 60);
  const ss = String(seconds % 60).padStart(2, "0");
  return `${mm}:${ss}`;
};

const MyBookings = () => {
  const dispatch = useAppDispatch();
  const { mine, connected, mineLoading, mineError } = useAppSelector(
    (state) => state.booking,
  );
  const online = useOnline();
  const hasExpiring = mine.some(
    (b) => b.status === "PENDING" && b.expiresAt !== null,
  );
  const now = useNow(1000, hasExpiring);

  useEffect(() => {
    void dispatch(getMyBookings());
  }, [dispatch]);

  // Refresh once the connection is back, so missed changes show up.
  useEffect(() => {
    if (online) void dispatch(getMyBookings());
  }, [online, dispatch]);

  const cancel = async (id: string) => {
    try {
      await dispatch(cancelBooking({ id })).unwrap();
      toast.success("Booking cancelled");
    } catch (error) {
      toast.error((error as { message?: string }).message ?? "Cancel failed");
    }
  };

  return (
    <div className="p-6 max-w-3xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">My bookings</h1>
        <span className="text-xs text-muted-foreground">
          {!online ? "Offline" : connected ? "Live" : "Reconnecting..."}
        </span>
      </div>
      {!online && <OfflineBanner />}
      {mineLoading && mine.length === 0 && (
        <LoadingView label="Loading your bookings..." />
      )}
      {mineError && (
        <ErrorView
          message={mineError}
          disabled={!online}
          onRetry={() => void dispatch(getMyBookings())}
        />
      )}
      {!mineLoading && !mineError && mine.length === 0 && (
        <EmptyView>
          You have no bookings yet. Use Find Ride to request a seat.
        </EmptyView>
      )}
      {mine.map((b) => {
        const left =
          b.status === "PENDING" ? countdown(b.expiresAt, now) : null;
        return (
          <Card key={b.id}>
            <CardContent className="p-4 flex items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge
                    variant={b.status === "ACCEPTED" ? "default" : "outline"}
                  >
                    {b.status}
                  </Badge>
                  <span className="text-sm">{STATUS_TEXT[b.status]}</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {b.seats} seat{b.seats > 1 ? "s" : ""}, parts{" "}
                  {b.pickupSegment + 1} to {b.dropSegment} of the route
                </p>
                <p className="text-sm">
                  {b.pricePaise !== null
                    ? `Price ${formatRupees(b.pricePaise)} (locked)`
                    : `Estimate ${formatRupees(b.estimatePaise)}`}
                </p>
                {left !== null && (
                  <p className="text-xs text-muted-foreground">
                    Expires in {left}
                  </p>
                )}
                {b.status === "WAITLISTED" && b.waitlistPosition !== null && (
                  <p className="text-xs text-muted-foreground">
                    Place {b.waitlistPosition} in the queue
                  </p>
                )}
              </div>
              {ACTIVE_BOOKING_STATUSES.includes(b.status) && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!online}
                  onClick={() => cancel(b.id)}
                >
                  Cancel
                </Button>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};

export default MyBookings;
