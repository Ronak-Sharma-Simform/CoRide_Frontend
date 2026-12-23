import { useEffect } from "react";
import { useAppDispatch } from "@/hooks/hooks";
import store from "@/store/store";
import { connectEvents } from "@/services/events";
import {
  bookingEvent,
  seatsEvent,
  setConnected,
} from "@/features/booking/store/booking.slice";
import {
  getMyBookings,
  getRideRequests,
} from "@/features/booking/store/booking.thunk";
import { getUserRides } from "@/features/ride/store/ride.thunk";
import type { TBooking } from "@/features/booking/validations/booking.validations";

// Opens the live event stream while the user is signed in and keeps the
// booking store in step with the server. Mount once, inside protected routes.
export const useEventStream = (enabled: boolean): void => {
  const dispatch = useAppDispatch();
  useEffect(() => {
    if (!enabled) return;
    const reload = (): void => {
      void dispatch(getMyBookings());
      void dispatch(getUserRides());
      Object.keys(store.getState().booking.requests).forEach((rideId) => {
        void dispatch(getRideRequests({ rideId }));
      });
    };
    const stop = connectEvents({
      getAccessToken: () => store.getState().auth.accessToken,
      onStatus: (connected) => dispatch(setConnected(connected)),
      onResync: reload,
      onEvent: (event) => {
        const data = event.data as Record<string, unknown> | null;
        if (!data) return;
        if (event.type === "booking.updated" && data.booking) {
          dispatch(bookingEvent(data.booking as TBooking));
        } else if (event.type === "ride.seats") {
          dispatch(seatsEvent(data as never));
        } else if (event.type === "ride.updated") {
          void dispatch(getUserRides());
          void dispatch(getMyBookings());
        }
      },
    });
    return stop;
  }, [enabled, dispatch]);
};
