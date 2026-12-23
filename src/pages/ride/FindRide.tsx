import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppDispatch, useAppSelector } from "@/hooks/hooks";
import {
  createBooking,
  searchRides,
} from "@/features/booking/store/booking.thunk";
import { clearSearch } from "@/features/booking/store/booking.slice";
import {
  formatRupees,
  type TCoordinate,
  type TSearchResult,
} from "@/features/booking/validations/booking.validations";
import { OfflineBanner } from "@/components/StateViews";
import { useOnline } from "@/hooks/useOnline";
import SearchMap from "./SearchMap";

const PAGE_SIZE = 10;

// datetime-local value (local time) for a Date.
const toLocalInput = (date: Date): string => {
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return shifted.toISOString().slice(0, 16);
};

const FindRide = () => {
  const dispatch = useAppDispatch();
  const { results, searching, searchError, hasMore } = useAppSelector(
    (state) => state.booking,
  );
  const online = useOnline();
  const [pickup, setPickup] = useState<TCoordinate | null>(null);
  const [drop, setDrop] = useState<TCoordinate | null>(null);
  const [start, setStart] = useState(() => toLocalInput(new Date()));
  const [end, setEnd] = useState(() =>
    toLocalInput(new Date(Date.now() + 3 * 3_600_000)),
  );
  const [seats, setSeats] = useState(1);
  const [distanceKm, setDistanceKm] = useState(2);
  const [selected, setSelected] = useState<TSearchResult | null>(null);
  const [searched, setSearched] = useState(false);
  // One key per booking attempt on a ride, kept so a retry cannot book twice.
  const keys = useRef(new Map<string, string>());

  const onPick = (point: TCoordinate) => {
    if (!pickup || (pickup && drop)) {
      setPickup(point);
      setDrop(null);
      dispatch(clearSearch());
      setSelected(null);
      setSearched(false);
    } else {
      setDrop(point);
    }
  };

  const search = (offset: number) => {
    if (!pickup || !drop) return;
    setSearched(true);
    void dispatch(
      searchRides({
        pickup,
        drop,
        windowStart: new Date(start).toISOString(),
        windowEnd: new Date(end).toISOString(),
        seats,
        maxDistanceKm: distanceKm,
        offset,
        limit: PAGE_SIZE,
      }),
    );
  };

  const book = async (ride: TSearchResult) => {
    if (!pickup || !drop) return;
    const waitlist = ride.availableSeats < seats;
    const key = `${ride.rideId}:${pickup.lat},${pickup.lng}:${drop.lat},${drop.lng}:${seats}:${waitlist}`;
    if (!keys.current.has(key)) keys.current.set(key, crypto.randomUUID());
    try {
      const out = await dispatch(
        createBooking({
          rideId: ride.rideId,
          pickup,
          drop,
          seats,
          joinWaitlist: waitlist,
          maxDistanceKm: distanceKm,
          idempotencyKey: keys.current.get(key)!,
        }),
      ).unwrap();
      keys.current.delete(key);
      toast.success(
        out.booking.status === "WAITLISTED"
          ? `Added to the waitlist (place ${out.booking.waitlistPosition ?? "-"})`
          : "Request sent. The driver has 15 minutes to answer.",
      );
    } catch (error) {
      const e = error as { code?: string; message?: string };
      if (e.code === "BOOKING_SEGMENT_FULL") {
        toast.error(
          "That part of the ride is full. Join the waitlist instead.",
        );
      } else {
        toast.error(e.message ?? "Booking failed");
      }
    }
  };

  const hint = useMemo(() => {
    if (!pickup) return "Click the map to set your pickup point.";
    if (!drop) return "Click the map again to set your drop point.";
    return "Pickup and drop set. Click the map to start over.";
  }, [pickup, drop]);

  return (
    <div className="flex flex-col lg:flex-row h-full">
      <div className="lg:w-[28rem] p-6 space-y-4 overflow-y-auto shrink-0">
        <h1 className="text-2xl font-bold">Find a ride</h1>
        <p className="text-sm text-muted-foreground">{hint}</p>
        {!online && <OfflineBanner />}

        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2 space-y-1">
            <Label htmlFor="find-start">Leave after</Label>
            <Input
              id="find-start"
              type="datetime-local"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </div>
          <div className="col-span-2 space-y-1">
            <Label htmlFor="find-end">Leave before</Label>
            <Input
              id="find-end"
              type="datetime-local"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="find-seats">Seats</Label>
            <Input
              id="find-seats"
              type="number"
              min={1}
              max={10}
              value={seats}
              onChange={(e) => setSeats(Math.max(1, Number(e.target.value)))}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="find-distance">Walk up to (km)</Label>
            <Input
              id="find-distance"
              type="number"
              min={0.5}
              max={10}
              step={0.5}
              value={distanceKm}
              onChange={(e) => setDistanceKm(Number(e.target.value))}
            />
          </div>
        </div>
        <Button
          className="w-full"
          disabled={!online || !pickup || !drop || searching}
          onClick={() => search(0)}
        >
          {!online
            ? "Offline"
            : searching && results.length === 0
              ? "Searching..."
              : "Search"}
        </Button>

        {searchError && (
          <p role="alert" className="text-sm text-red-500">
            {searchError}
          </p>
        )}
        {searched && !searching && !searchError && results.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No rides match. Try a wider time window or a longer walk.
          </p>
        )}

        <div className="space-y-3">
          {results.map((ride) => (
            <Card
              key={ride.rideId}
              className={
                selected?.rideId === ride.rideId ? "ring-2 ring-primary" : ""
              }
            >
              <CardContent className="p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{ride.driver.name}</span>
                  <span className="text-sm">
                    ★ {ride.driver.rating.toFixed(1)}
                  </span>
                </div>
                <p className="text-sm">
                  {new Date(ride.departureTime).toLocaleString()}{" "}
                  <span className="text-muted-foreground">
                    (pickup time is an estimate)
                  </span>
                </p>
                <p className="text-sm text-muted-foreground">
                  Walk to pickup about {Math.round(ride.score.walkingMeters)} m,{" "}
                  {Math.round(ride.score.timeDiffMinutes)} min from your window
                </p>
                <div className="flex items-center justify-between">
                  <span className="font-semibold">
                    {formatRupees(ride.estimatePaise)}{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      estimate
                    </span>
                  </span>
                  {ride.availableSeats >= seats ? (
                    <Badge>{ride.availableSeats} seats free</Badge>
                  ) : (
                    <Badge variant="outline">Full on some parts</Badge>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelected(ride)}
                  >
                    Show on map
                  </Button>
                  <Button
                    size="sm"
                    disabled={!online}
                    onClick={() => book(ride)}
                  >
                    {ride.availableSeats >= seats
                      ? "Request seat"
                      : "Join waitlist"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
          {hasMore && (
            <Button
              variant="outline"
              className="w-full"
              disabled={!online || searching}
              onClick={() => search(results.length)}
            >
              Load more
            </Button>
          )}
        </div>
      </div>
      <div className="flex-1 min-h-[24rem]">
        <SearchMap
          pickup={pickup}
          drop={drop}
          onPick={onPick}
          selected={selected}
        />
      </div>
    </div>
  );
};

export default FindRide;
