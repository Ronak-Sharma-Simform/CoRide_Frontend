import { useEffect, useState } from "react";
import {
  EmptyView,
  ErrorView,
  LoadingView,
  OfflineBanner,
} from "@/components/StateViews";
import { useOnline } from "@/hooks/useOnline";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAppDispatch, useAppSelector } from "@/hooks/hooks";
import {
  acceptBooking,
  getRideRequests,
  getSegmentUsage,
  rejectBooking,
} from "@/features/booking/store/booking.thunk";
import { getUserRides } from "@/features/ride/store/ride.thunk";
import { formatRupees } from "@/features/booking/validations/booking.validations";

const RideRequests = () => {
  const dispatch = useAppDispatch();
  const rides = useAppSelector((state) => state.ride.ride);
  const { requests, usage, requestsLoading, requestsError } = useAppSelector(
    (state) => state.booking,
  );
  const [rideId, setRideId] = useState<string>("");
  const online = useOnline();

  useEffect(() => {
    void dispatch(getUserRides());
  }, [dispatch]);

  useEffect(() => {
    if (!rideId && rides.length > 0) setRideId(rides[0].id);
  }, [rides, rideId]);

  useEffect(() => {
    if (!rideId) return;
    void dispatch(getRideRequests({ rideId }));
    void dispatch(getSegmentUsage({ rideId }));
  }, [rideId, dispatch]);

  const reload = () => {
    if (!rideId) return;
    void dispatch(getRideRequests({ rideId }));
    void dispatch(getSegmentUsage({ rideId }));
  };

  // Refresh once the connection is back, so missed changes show up.
  useEffect(() => {
    if (online && rideId) {
      void dispatch(getRideRequests({ rideId }));
      void dispatch(getSegmentUsage({ rideId }));
    }
  }, [online, rideId, dispatch]);

  const decide = async (id: string, action: "accept" | "reject") => {
    try {
      await dispatch(
        (action === "accept" ? acceptBooking : rejectBooking)({ id }),
      ).unwrap();
      toast.success(
        action === "accept" ? "Request accepted" : "Request rejected",
      );
      void dispatch(getSegmentUsage({ rideId }));
    } catch (error) {
      const e = error as { code?: string; message?: string };
      toast.error(
        e.code === "BOOKING_SEGMENT_FULL"
          ? "No seat is free on that part of the route any more."
          : e.code === "BOOKING_EXPIRED"
            ? "This request has expired."
            : (e.message ?? "Action failed"),
      );
      void dispatch(getRideRequests({ rideId }));
    }
  };

  const loaded = requests[rideId];
  const list = loaded ?? [];
  const seatUsage = usage[rideId];

  return (
    <div className="p-6 max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">Ride requests</h1>
      {!online && <OfflineBanner />}
      {rides.length === 0 ? (
        <EmptyView>You have not posted a ride yet.</EmptyView>
      ) : (
        <select
          aria-label="Ride"
          value={rideId}
          onChange={(e) => setRideId(e.target.value)}
          className="w-full border p-2 rounded"
        >
          {rides.map((r) => (
            <option key={r.id} value={r.id}>
              {new Date(r.departureTime).toLocaleString()} ({r.status})
            </option>
          ))}
        </select>
      )}

      {seatUsage && (
        <Card>
          <CardContent className="p-4 space-y-2">
            <p className="text-sm font-medium">
              Seats used on each part of the route
              {seatUsage.reservedSeats > 0 &&
                ` (${seatUsage.reservedSeats} taken outside the app)`}
            </p>
            <div className="flex gap-1">
              {seatUsage.segments.map((s) => (
                <div
                  key={s.index}
                  title={`Part ${s.index + 1}: ${s.seatsUsed} of ${seatUsage.totalSeats}`}
                  className={`flex-1 rounded text-center text-xs py-1 ${
                    s.free <= 0
                      ? "bg-red-100 text-red-700"
                      : "bg-green-100 text-green-700"
                  }`}
                >
                  {s.seatsUsed}/{seatUsage.totalSeats}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {requestsLoading && !loaded && (
        <LoadingView label="Loading requests..." />
      )}
      {requestsError && (
        <ErrorView
          message={requestsError}
          disabled={!online}
          onRetry={reload}
        />
      )}
      {rideId && loaded && list.length === 0 && (
        <EmptyView>No requests yet.</EmptyView>
      )}
      {list.map((b) => (
        <Card key={b.id}>
          <CardContent className="p-4 flex items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Badge
                  variant={b.status === "ACCEPTED" ? "default" : "outline"}
                >
                  {b.status}
                </Badge>
                <span className="text-sm">
                  {b.seats} seat{b.seats > 1 ? "s" : ""}, parts{" "}
                  {b.pickupSegment + 1} to {b.dropSegment}
                </span>
              </div>
              <p className="text-sm text-muted-foreground">
                {b.pricePaise !== null
                  ? `Price ${formatRupees(b.pricePaise)} (locked)`
                  : `Estimate ${formatRupees(b.estimatePaise)}`}
              </p>
            </div>
            {b.status === "PENDING" && (
              <div className="flex gap-2">
                <Button
                  size="sm"
                  disabled={!online}
                  onClick={() => decide(b.id, "accept")}
                >
                  Accept
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!online}
                  onClick={() => decide(b.id, "reject")}
                >
                  Reject
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

export default RideRequests;
